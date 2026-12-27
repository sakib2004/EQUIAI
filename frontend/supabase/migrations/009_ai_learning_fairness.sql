-- 009: author feedback (the only reward source), verified labels, controlled model updates, fairness monitor, consent, Phase 2 partition.
-- Principles enforced here: rewards come from the AUTHOR's response only; votes, approvals and Admin/Executive decisions never become rewards;
-- verified labels are a separate stream; a model update needs enough feedback and System Admin sign-off with written reasoning; rollback is retained.

alter table public.governance_settings
  add column if not exists require_consent_for_learning boolean not null default true,
  add column if not exists consent_version_required text;

-- ---------------------------------------------------------------- consent
create or replace function public.has_consent(p_user uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select c.accepted and (s.consent_version_required is null or c.consent_version = s.consent_version_required)
                   from public.consent_records c, public.governance_settings s
                   where c.user_id = p_user and s.id = 1 order by c.created_at desc, c.id desc limit 1), false)
$$;

create or replace function public.record_consent(p_version text, p_accept boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if coalesce(trim(p_version), '') = '' then raise exception 'A consent version is required'; end if;
  insert into public.consent_records(user_id, consent_version, accepted) values (auth.uid(), trim(p_version), p_accept);
end $$;

-- ---------------------------------------------------------------- author feedback on the tag suggestion (Suggestion Agent reward)
create or replace function public.ai_record_suggestion_response(p_request uuid, p_action text, p_final_tags text[]) returns jsonb
  language plpgsql security definer set search_path = public as $$
declare r public.requests; i public.rl_interactions; resp public.responses; prev text[]; t text; outcome text;
begin
  select * into r from public.requests where id = p_request;
  if not found or r.initiator_id <> auth.uid() then raise exception 'Request not found'; end if;
  if r.status in ('ai_pending','not_policy','declined','closed') then raise exception 'Tag suggestions are not available at this stage'; end if;
  if p_action not in ('accepted','ignored','replaced','removed') then raise exception 'Unknown action'; end if;
  if not public.ai_valid_tags(p_final_tags) then raise exception 'Choose 1 to 4 valid reason tags'; end if;
  select * into i from public.rl_interactions where request_id = p_request and component = 'suggestion' for update;
  if not found then raise exception 'There is no tag suggestion for this request'; end if;
  if i.author_response is not null then raise exception 'You already responded to this suggestion'; end if;
  select * into resp from public.responses where request_id = p_request and user_id = auth.uid() order by created_at limit 1;
  if not found then raise exception 'Add your own response (stance and tags) first'; end if;
  prev := resp.tags;
  if p_action = 'accepted' and not (i.action_id = any(p_final_tags)) then raise exception 'Accepted means the suggested tag is among your tags'; end if;
  if p_action <> 'accepted' and i.action_id = any(p_final_tags) then raise exception 'The suggested tag is among your tags, so the action is accepted'; end if;
  if p_action = 'replaced' and p_final_tags <@ prev and prev <@ p_final_tags then raise exception 'Replaced means you chose a different tag'; end if;
  update public.responses set tags = p_final_tags where id = resp.id;                          -- the author's own response
  update public.rl_interactions set author_response = p_action, reward = public.ai_reward('suggestion', p_action), responded_at = now() where id = i.id;
  foreach t in array p_final_tags loop
    insert into public.tag_provenance(request_id, response_id, tag_id, provenance, outcome)
      values (p_request, resp.id, t, case when t = i.action_id then 'ai_suggested' else 'user_generated' end, case when t = i.action_id then 'accepted' end);
  end loop;
  if p_action <> 'accepted' then
    outcome := case p_action when 'replaced' then 'edited' when 'removed' then 'rejected' else 'ignored' end;
    insert into public.tag_provenance(request_id, response_id, tag_id, provenance, outcome) values (p_request, resp.id, i.action_id, 'ai_suggested', outcome);
  end if;
  perform public.log_event(p_request, 'tag_suggestion_response', jsonb_build_object('action', p_action));
  return jsonb_build_object('action', p_action, 'reward', public.ai_reward('suggestion', p_action));
end $$;

-- author's rating of the explanation (Transparency Agent reward)
create or replace function public.ai_record_transparency_rating(p_request uuid, p_rating text) returns jsonb
  language plpgsql security definer set search_path = public as $$
declare r public.requests; i public.rl_interactions;
begin
  select * into r from public.requests where id = p_request;
  if not found or r.initiator_id <> auth.uid() then raise exception 'Request not found'; end if;
  if p_rating not in ('helpful','no_rating','not_helpful') then raise exception 'Unknown rating'; end if;
  select * into i from public.rl_interactions where request_id = p_request and component = 'transparency' for update;
  if not found then raise exception 'There is no explanation to rate for this request'; end if;
  if i.author_response is not null then raise exception 'You already rated this explanation'; end if;
  update public.rl_interactions set author_response = p_rating, reward = public.ai_reward('transparency', p_rating), responded_at = now() where id = i.id;
  perform public.log_event(p_request, 'explanation_rating', jsonb_build_object('rating', p_rating));
  return jsonb_build_object('rating', p_rating, 'reward', public.ai_reward('transparency', p_rating));
end $$;

-- Ambiguous resolved as Policy: the two bandit decisions are made when the author needs them (service role, once).
create or replace function public.ai_save_bandit(p_request uuid, p_bandit jsonb) returns void language plpgsql security definer set search_path = public as $$
declare r public.requests; mv public.model_versions;
begin
  select * into r from public.requests where id = p_request for update;
  if not found or r.ambiguous_resolution is distinct from 'Policy' or r.current_prediction_id is null or r.ai_category is null then
    raise exception 'A bandit decision is only made here for an Ambiguous request that the System Admin resolved as Policy'; end if;
  if exists (select 1 from public.rl_interactions where request_id = p_request) then raise exception 'Decisions already logged for this request'; end if;
  select * into mv from public.model_versions where policy_set_id = r.policy_set_id and status = 'active';
  if mv.id is null then raise exception 'No active model version for this policy set'; end if;
  perform public._log_bandit(p_request, r.current_prediction_id, r.policy_set_id, mv.id, r.ai_category, p_bandit);
end $$;

-- ---------------------------------------------------------------- verified labels: checked Admin decisions and flags, kept apart from RL rewards
create or replace function public.verify_admin_label(p_review uuid, p_note text default null) returns void language plpgsql security definer set search_path = public as $$
declare a public.admin_reviews; r public.requests;
begin
  if public.my_role() <> 'admin' then raise exception 'Only the System Admin can verify a label'; end if;
  select * into a from public.admin_reviews where id = p_review;
  if not found or not a.verified_label_candidate then raise exception 'This review is not a verified-label candidate'; end if;
  if a.reviewer_id = auth.uid() and (select count(*) from public.profiles where role = 'admin') > 1 then raise exception 'A different System Admin must check this label'; end if;
  select * into r from public.requests where id = a.request_id;
  insert into public.verified_labels(policy_set_id, admin_review_id, request_id, label_kind, label_value, verified_by, verified_by_name, note)
    values (r.policy_set_id, a.id, a.request_id, case when a.review_type = 'ambiguous_review' then 'policy_status' else 'flag' end,
            case when a.review_type = 'ambiguous_review' then a.ambiguous_resolution else 'flag_raised' end, auth.uid(), public.my_name(), p_note);
end $$;

-- ---------------------------------------------------------------- controlled continuous learning
create or replace function public._meta_counts(p_set uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare s public.governance_settings; cutoff timestamptz; fe int; vl int; cr int;
begin
  select * into s from public.governance_settings where id = 1;
  select coalesce(max(cycle_cutoff_at), '-infinity'::timestamptz) into cutoff from public.training_events where policy_set_id = p_set and outcome <> 'insufficient_data';
  select count(*) into fe from public.rl_interactions i join public.requests r on r.id = i.request_id
    where i.policy_set_id = p_set and i.author_response is not null and i.responded_at > cutoff and (not s.require_consent_for_learning or public.has_consent(r.initiator_id));
  select count(*) into vl from public.verified_labels v join public.requests r on r.id = v.request_id
    where v.policy_set_id = p_set and v.created_at > cutoff and (not s.require_consent_for_learning or public.has_consent(r.initiator_id));
  select count(*) into cr from public.requests where policy_set_id = p_set;
  return jsonb_build_object('policy_set_id', p_set, 'cycle_cutoff_at', cutoff, 'new_feedback_events', fe, 'new_verified_labels', vl, 'cumulative_requests', cr,
    'min_feedback_events', s.min_feedback_events, 'min_verified_labels', s.min_verified_labels,
    'update_cycle_allowed', fe >= s.min_feedback_events and vl >= s.min_verified_labels);
end $$;

create or replace function public.meta_update_status() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if public.my_role() <> 'admin' then raise exception 'Only the System Admin can see the learning status'; end if;
  return public._meta_counts(public.default_policy_set()) || jsonb_build_object('note',
    'Allowed means a CANDIDATE model may be built. Promotion needs OPE, a fairness audit, leakage checks (the locked test partition never sees real user data) and System Admin approval with written reasoning.');
end $$;

-- called by the offline training pipeline (service role) when a batch candidate has been built and evaluated
create or replace function public.register_model_candidate(p_label text, p_freeze_hash text, p_files jsonb, p_checks jsonb, p_notes text default null) returns uuid
  language plpgsql security definer set search_path = public as $$
declare c jsonb; act public.model_versions; vid uuid; set_id uuid := public.default_policy_set();
begin
  c := public._meta_counts(set_id);
  if not (c->>'update_cycle_allowed')::boolean then raise exception 'Not enough author feedback and verified labels yet for a candidate (% / % events, % / % labels)',
    c->>'new_feedback_events', c->>'min_feedback_events', c->>'new_verified_labels', c->>'min_verified_labels'; end if;
  select * into act from public.model_versions where policy_set_id = set_id and status = 'active';
  insert into public.model_versions(policy_set_id, version_label, freeze_hash, files_sha256, status, is_pilot_synthetic, release_checks, previous_version_id, notes)
    values (set_id, p_label, p_freeze_hash, coalesce(p_files, '{}'), 'candidate', false, coalesce(p_checks, '{}'), act.id, p_notes) returning id into vid;
  insert into public.training_events(policy_set_id, new_feedback_events, new_verified_labels, cumulative_requests, outcome, candidate_model_version_id)
    values (set_id, (c->>'new_feedback_events')::int, (c->>'new_verified_labels')::int, (c->>'cumulative_requests')::int, 'candidate_created', vid);
  return vid;
end $$;

create or replace function public.approve_model_version(p_version uuid, p_reasoning text) returns void language plpgsql security definer set search_path = public as $$
declare v public.model_versions; k text; c jsonb;
begin
  if public.my_role() <> 'admin' then raise exception 'Only the System Admin can approve a model version'; end if;
  if length(coalesce(trim(p_reasoning), '')) < 20 then raise exception 'Written reasoning is required (at least 20 characters)'; end if;
  select * into v from public.model_versions where id = p_version for update;
  if not found or v.status <> 'candidate' then raise exception 'Only a candidate can be approved'; end if;
  foreach k in array array['ope_ok', 'fairness_not_widened', 'leakage_ok', 'locked_test_clean'] loop
    if coalesce((v.release_checks->>k)::boolean, false) is not true then raise exception 'Release check "%" has not passed', k; end if;
  end loop;
  update public.model_versions set status = 'retired' where policy_set_id = v.policy_set_id and status = 'active';
  update public.model_versions set status = 'active', approved_by_name = public.my_name(), approved_at = now(), approval_reasoning = trim(p_reasoning) where id = p_version;
  c := public._meta_counts(v.policy_set_id);
  insert into public.training_events(policy_set_id, new_feedback_events, new_verified_labels, cumulative_requests, outcome, candidate_model_version_id, note)
    values (v.policy_set_id, (c->>'new_feedback_events')::int, (c->>'new_verified_labels')::int, (c->>'cumulative_requests')::int, 'candidate_approved', p_version, trim(p_reasoning));
end $$;

create or replace function public.reject_model_version(p_version uuid, p_reasoning text) returns void language plpgsql security definer set search_path = public as $$
declare v public.model_versions; c jsonb;
begin
  if public.my_role() <> 'admin' then raise exception 'Only the System Admin can reject a model version'; end if;
  if length(coalesce(trim(p_reasoning), '')) < 10 then raise exception 'Written reasoning is required'; end if;
  select * into v from public.model_versions where id = p_version for update;
  if not found or v.status <> 'candidate' then raise exception 'Only a candidate can be rejected'; end if;
  update public.model_versions set status = 'rejected', approval_reasoning = trim(p_reasoning), approved_by_name = public.my_name(), approved_at = now() where id = p_version;
  c := public._meta_counts(v.policy_set_id);
  insert into public.training_events(policy_set_id, new_feedback_events, new_verified_labels, cumulative_requests, outcome, candidate_model_version_id, note)
    values (v.policy_set_id, (c->>'new_feedback_events')::int, (c->>'new_verified_labels')::int, (c->>'cumulative_requests')::int, 'candidate_rejected', p_version, trim(p_reasoning));
end $$;

create or replace function public.rollback_model_version(p_reasoning text) returns void language plpgsql security definer set search_path = public as $$
declare act public.model_versions; c jsonb;
begin
  if public.my_role() <> 'admin' then raise exception 'Only the System Admin can roll back a model version'; end if;
  if length(coalesce(trim(p_reasoning), '')) < 20 then raise exception 'Written reasoning is required (at least 20 characters)'; end if;
  select * into act from public.model_versions where policy_set_id = public.default_policy_set() and status = 'active' for update;
  if not found or act.previous_version_id is null then raise exception 'There is no earlier version to roll back to'; end if;
  update public.model_versions set status = 'rolled_back', approval_reasoning = coalesce(approval_reasoning, '') || E'\nROLLED BACK: ' || trim(p_reasoning) where id = act.id;
  update public.model_versions set status = 'active' where id = act.previous_version_id;
  c := public._meta_counts(act.policy_set_id);
  insert into public.training_events(policy_set_id, new_feedback_events, new_verified_labels, cumulative_requests, outcome, candidate_model_version_id, note)
    values (act.policy_set_id, (c->>'new_feedback_events')::int, (c->>'new_verified_labels')::int, (c->>'cumulative_requests')::int, 'rolled_back', act.id, trim(p_reasoning));
end $$;

-- ---------------------------------------------------------------- fairness monitor (author role only; descriptive; same alert rule as the notebook)
-- Alert for a metric: at least two groups with n >= fairness_min_group_n, gap between highest and lowest rate >= fairness_gap,
-- and their 95% Wilson intervals do not overlap. Groups below the minimum size are suppressed (no rate shown).
create or replace function public.fairness_metrics() returns table (family text, metric text, grp text, n integer, events integer, rate numeric, ci_low numeric, ci_high numeric,
  suppressed boolean, eligible_groups integer, gap numeric, status text) language plpgsql stable security definer set search_path = public as $$
declare s public.governance_settings;
begin
  if public.my_role() <> 'admin' then raise exception 'Only the System Admin can see the fairness monitor'; end if;
  select * into s from public.governance_settings where id = 1;
  return query
  with obs as (
    select 'routing'::text fam, 'sent_to_admin_review'::text m, r.initiator_role g, (p.m1_class = 'Ambiguous') ev
      from public.requests r join public.model_predictions p on p.id = r.current_prediction_id where r.ai_status = 'ok'
    union all select 'routing', 'stopped_as_non_policy', r.initiator_role, (p.m1_class = 'Non-policy')
      from public.requests r join public.model_predictions p on p.id = r.current_prediction_id where r.ai_status = 'ok'
    union all select 'admin', 'ambiguous_resolved_as_policy', r.initiator_role, (a.ambiguous_resolution = 'Policy')
      from public.admin_reviews a join public.requests r on r.id = a.request_id where a.review_type = 'ambiguous_review'
    union all select 'admin', 'policy_review_flag_rate', r.initiator_role, a.flag_raised
      from public.admin_reviews a join public.requests r on r.id = a.request_id where a.review_type = 'policy_review'
    union all select 'suggestion', 'tag_accepted', r.initiator_role, (i.author_response = 'accepted')
      from public.rl_interactions i join public.requests r on r.id = i.request_id where i.component = 'suggestion' and i.author_response is not null
    union all select 'transparency', 'explanation_helpful', r.initiator_role, (i.author_response = 'helpful')
      from public.rl_interactions i join public.requests r on r.id = i.request_id where i.component = 'transparency' and i.author_response in ('helpful','not_helpful')
  ), agg as (
    select fam, m, g, count(*)::int nn, count(*) filter (where ev)::int e from obs group by fam, m, g
  ), w as (
    select fam, m, g, nn, e, (nn < s.fairness_min_group_n) sup,
           e::numeric / nn p,
           (e::numeric / nn + 1.96 ^ 2 / (2 * nn)) / (1 + 1.96 ^ 2 / nn) ctr,
           1.96 * sqrt((e::numeric / nn) * (1 - e::numeric / nn) / nn + 1.96 ^ 2 / (4 * nn::numeric * nn::numeric)) / (1 + 1.96 ^ 2 / nn) half
    from agg
  ), el as (
    select fam, m, count(*) filter (where not sup)::int k, max(p) filter (where not sup) hi, min(p) filter (where not sup) lo from w group by fam, m
  ), ext as (
    select w.fam, w.m,
      (select min(w2.ctr - w2.half) from w w2 where w2.fam = w.fam and w2.m = w.m and not w2.sup and w2.p = el.hi) hi_lo_ci,
      (select max(w2.ctr + w2.half) from w w2 where w2.fam = w.fam and w2.m = w.m and not w2.sup and w2.p = el.lo) lo_hi_ci
    from w join el using (fam, m) group by w.fam, w.m, el.hi, el.lo
  )
  select w.fam, w.m, w.g, w.nn, w.e, case when w.sup then null else round(w.p, 4) end, case when w.sup then null else round(greatest(w.ctr - w.half, 0), 4) end,
         case when w.sup then null else round(least(w.ctr + w.half, 1), 4) end, w.sup, el.k, case when el.k >= 2 then round(el.hi - el.lo, 4) end,
         case when el.k < 2 then 'insufficient_data'
              when el.hi - el.lo >= s.fairness_gap and ext.hi_lo_ci > ext.lo_hi_ci then 'alert' else 'ok' end
  from w join el using (fam, m) join ext using (fam, m) order by w.fam, w.m, w.g;
end $$;

-- ---------------------------------------------------------------- Phase 2 data rules
-- Every author falls into a fixed partition by hash, never reassigned. Real user data can NEVER enter the synthetic pilot's locked test,
-- and Phase 2 gets its own locked test: 'locked_test' authors are excluded from every training export below.
create or replace function public.phase2_partition(p_author uuid) returns text language sql immutable as $$
  select case when (('x' || substr(md5(p_author::text || 'equiai-phase2-locked-test-v1'), 1, 8))::bit(32)::bigint % 5) = 0 then 'locked_test' else 'development' end
$$;

create or replace view public.phase2_training_export with (security_invoker = true) as
  select r.id as request_id, r.policy_set_id, r.initiator_role as author_role, r.title, r.description,
         p.m1_class as predicted_class, p.m2_category as predicted_category, r.ambiguous_resolution, r.ai_route, r.created_at
  from public.requests r left join public.model_predictions p on p.id = r.current_prediction_id
  where public.my_role() = 'admin' and public.has_consent(r.initiator_id) and public.phase2_partition(r.initiator_id) = 'development';

create or replace function public.ai_public_info() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('ai_enabled', s.ai_enabled, 'ai_routing_enabled', s.ai_routing_enabled, 'model_version', mv.version_label, 'pilot', coalesce(mv.is_pilot_synthetic, true), 'pilot_notice', mv.notes,
                            'consent_version_required', s.consent_version_required, 'consented', public.has_consent(auth.uid()))
  from public.governance_settings s left join public.model_versions mv on mv.policy_set_id = public.default_policy_set() and mv.status = 'active' where s.id = 1
$$;

-- System Admin switch: AI off / SHADOW (default: the original app screens keep working) / ROUTING (requests are routed by the AI class).
create or replace function public.admin_set_ai_mode(p_enabled boolean, p_routing boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if public.my_role() <> 'admin' then raise exception 'Only the System Admin can change the AI mode'; end if;
  if p_routing and not p_enabled then raise exception 'Routing needs AI to be enabled'; end if;
  if p_enabled and not exists (select 1 from public.model_versions where policy_set_id = public.default_policy_set() and status = 'active') then
    raise exception 'No active model version'; end if;
  if not p_routing then      -- leaving routing mode: requests waiting for AI or for an Ambiguous decision would be stranded
    select count(*) into n from public.requests where status in ('ai_pending', 'ambiguous_review');
    if n > 0 then raise exception '% request(s) are waiting for AI triage or an Ambiguous decision; resolve them first', n; end if;
  end if;
  update public.governance_settings set ai_enabled = p_enabled, ai_routing_enabled = p_routing where id = 1;
  return jsonb_build_object('ai_enabled', p_enabled, 'ai_routing_enabled', p_routing);
end $$;

-- ---------------------------------------------------------------- grants
do $$
declare f text;
begin
  foreach f in array array['ai_save_bandit(uuid,jsonb)', 'register_model_candidate(text,text,jsonb,jsonb,text)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
  foreach f in array array['ai_record_suggestion_response(uuid,text,text[])', 'ai_record_transparency_rating(uuid,text)', 'record_consent(text,boolean)', 'verify_admin_label(uuid,text)',
                           'meta_update_status()', 'admin_set_ai_mode(boolean,boolean)', 'approve_model_version(uuid,text)', 'reject_model_version(uuid,text)', 'rollback_model_version(text)', 'fairness_metrics()', 'ai_public_info()',
                           'has_consent(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
  revoke all on function public._meta_counts(uuid) from public, anon, authenticated;
  grant execute on function public._meta_counts(uuid) to service_role;
  revoke all on public.phase2_training_export from anon;
end $$;
