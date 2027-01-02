-- 008: AI triage, eligibility routing, author resubmission and System Admin review (EquiAI architecture v7).
--
-- Flow:  create_request -> ai_status 'pending' -> the FastAPI worker (service role) triages it -> ai_save_prediction.
-- In ROUTING MODE (governance_settings.ai_routing_enabled) the request waits in status 'ai_pending' and is then routed:
--   Policy      -> 'scope_review'      System Admin policy review: grammar-only fixes (original kept), may FLAG a concern, then voting
--   Ambiguous   -> 'ambiguous_review'  System Admin decides Policy or Non-policy with written reasoning
--   Non-policy  -> 'not_policy'        stops with a reason; the author may edit and resubmit (the model runs again on the new text)
-- In SHADOW MODE (the default) nothing is routed: the request keeps its normal status and the prediction is only attached.
-- If the AI fails or times out the request goes to / stays in 'scope_review' with ai_status 'failed' (manual path); nothing is lost.
-- Model output is a suggestion for human review, never a decision.

-- ---------------------------------------------------------------- helpers
create or replace function public.ai_input_hash(p_title text, p_description text) returns text language sql immutable as
$$ select encode(sha256(convert_to(coalesce(p_title, '') || E'\n' || coalesce(p_description, ''), 'UTF8')), 'hex') $$;

create or replace function public.ai_valid_tags(p_tags text[]) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(array_length(p_tags, 1), 0) between 1 and 4
     and p_tags <@ (array['cost','fairness','feasibility','academic_integrity','student_wellbeing','flexibility','workload','enforcement','clarity','safety']
                    || coalesce((select array_agg(tag_id) from public.tag_vocabulary where active), '{}'::text[]))
$$;

create or replace function public._notify(p_request uuid, p_user uuid, p_kind text, p_message text) returns void
  language sql security definer set search_path = public as
$$ insert into public.request_notices(request_id, user_id, kind, message) values (p_request, p_user, p_kind, p_message) $$;

-- crude guard that an Admin edit is a spelling/grammar fix and not a rewrite: at least 80% of the distinct words must be shared
create or replace function public._grammar_only(a text, b text) returns boolean language sql immutable as $$
  with wa as (select distinct lower(w) w from regexp_split_to_table(coalesce(a, ''), '[^[:alnum:]]+') w where w <> ''),
       wb as (select distinct lower(w) w from regexp_split_to_table(coalesce(b, ''), '[^[:alnum:]]+') w where w <> '')
  select case when (select count(*) from wa) + (select count(*) from wb) = 0 then true
    else (select count(*) from wa join wb using (w))::numeric / nullif((select count(*) from (select w from wa union select w from wb) u), 0) >= 0.80 end
$$;

-- ---------------------------------------------------------------- visibility: AI-only stages are private to the author and the System Admin
create or replace function public.can_see_request(p uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.requests r where r.id = p and (
    public.my_role() = 'admin' or r.initiator_id = auth.uid()
    or (r.status not in ('ai_pending','not_policy','ambiguous_review')
        and (public.my_role() in ('executive','faculty') or (public.my_role() = 'student' and r.initiator_role <> 'executive')))))
$$;

-- ---------------------------------------------------------------- governance tally: round to 4 decimals (half up) before comparing, as the validated rule does
create or replace function public._tally(p_request uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  r public.requests;
  s public.governance_settings;
  q uuid;
  w jsonb;
  g text;
  n_yes int;
  n int;
  sz int;
  part numeric;
  met boolean;
  share numeric;
  wt numeric;
  score numeric := 0;
  all_groups_floor_met boolean := true;
  groups jsonb := '{}'::jsonb;
begin
  select * into r from public.requests where id = p_request;
  if not found then raise exception 'Request not found'; end if;
  select * into s from public.governance_settings where id = 1;
  select id into q from public.request_questions where request_id = p_request order by position limit 1;

  if r.initiator_kind = 'student' then
    w := jsonb_build_object('executive', s.w_student_exec, 'faculty', s.w_student_fac, 'student', s.w_student_stu);
  else
    w := jsonb_build_object('executive', s.w_staff_exec, 'faculty', s.w_staff_fac);
  end if;

  foreach g in array array['executive', 'faculty', 'student'] loop
    if not (w ? g) then
      groups := groups || jsonb_build_object(g, jsonb_build_object('required', false));
      continue;
    end if;
    wt := (w->>g)::numeric;
    select count(*) filter (where stance = 'yes'), count(*) into n_yes, n
      from public.responses where question_id = q and role = g;
    select count(*) into sz from public.profiles where role = g;
    part := case when sz > 0 then n::numeric / sz else 0 end;
    met := sz > 0 and n > 0 and part >= s.participation_floor;
    share := case when n > 0 then n_yes::numeric / n else 0 end;

    if not met then
      all_groups_floor_met := false;
    else
      score := score + wt * share;
    end if;

    groups := groups || jsonb_build_object(g, jsonb_build_object(
      'required', true, 'weight', wt, 'yes', n_yes, 'responders', n, 'size', sz,
      'participation', round(part, 3), 'floor_met', met, 'share', round(share, 3),
      'points', round(wt * share * 100, 1),
      'counted', case when met then round(wt * share * 100, 1) else 0 end
    ));
  end loop;

  score := round(score, 4);
  return jsonb_build_object(
    'kind', r.initiator_kind,
    'weighted_pct', round(score * 100, 1),
    'threshold_pct', s.threshold * 100,
    'floor_pct', s.participation_floor * 100,
    'all_groups_floor_met', all_groups_floor_met,
    'threshold_met', all_groups_floor_met and score >= s.threshold,
    'groups', groups
  );
end $$;

-- ---------------------------------------------------------------- voting: reason tags may now come from the 108-tag vocabulary as well as the legacy list
create or replace function public.cast_vote(p_question uuid, p_stance text, p_tags text[], p_reasoning text) returns void
  language plpgsql security definer set search_path = public as $$
declare me public.profiles; r public.requests; qr public.request_questions;
begin
  select * into me from public.profiles where id = auth.uid();
  if me.id is null then raise exception 'Not signed in'; end if;
  if me.role not in ('student','faculty','executive') then raise exception 'Your role carries no voting weight'; end if;
  select * into qr from public.request_questions where id = p_question;
  if not found then raise exception 'Question not found'; end if;
  select * into r from public.requests where id = qr.request_id;
  if not public.can_see_request(r.id) then raise exception 'Request not found'; end if;
  if r.status <> 'voting' or r.voting_closes_at < now() then raise exception 'Voting is not open for this request'; end if;
  if r.initiator_kind <> 'student' and me.role = 'student' then raise exception 'A student vote is not required for this request'; end if;
  if p_stance not in ('yes','no') then raise exception 'Choose yes or no'; end if;
  if not public.ai_valid_tags(p_tags) then raise exception 'Choose 1 to 4 reason tags'; end if;
  insert into public.responses(question_id, request_id, user_id, role, stance, tags, reasoning)
    values (p_question, r.id, me.id, me.role, p_stance, p_tags, nullif(trim(coalesce(p_reasoning,'')),''))
    on conflict (question_id, user_id) do update set stance = excluded.stance, tags = excluded.tags, reasoning = excluded.reasoning, role = excluded.role, created_at = now();
  perform public.evaluate_threshold(r.id);
end $$;

-- ---------------------------------------------------------------- create_request: same signature; now enters AI triage when enabled
create or replace function public.create_request(p_policy uuid, p_title text, p_description text, p_proposed text, p_question text, p_stance text, p_tags text[], p_reasoning text)
  returns uuid language plpgsql security definer set search_path = public as $$
declare me public.profiles; rid uuid; qid uuid; kind text; s public.governance_settings; ai_on boolean; why text; st text;
begin
  select * into me from public.profiles where id = auth.uid();
  if me.id is null then raise exception 'Not signed in'; end if;
  if coalesce(trim(p_title),'') = '' or coalesce(trim(p_question),'') = '' then raise exception 'A name and a yes/no question are required'; end if;
  if not exists (select 1 from public.policies where id = p_policy) then raise exception 'Choose a policy'; end if;
  if p_tags is not null and coalesce(array_length(p_tags,1),0) > 0 and not public.ai_valid_tags(p_tags) then raise exception 'Choose 1 to 4 valid reason tags'; end if;
  select * into s from public.governance_settings where id = 1;
  kind := case when me.role = 'student' then 'student' else 'executive_body_or_faculty' end;
  ai_on := s.ai_enabled and coalesce(trim(p_description), '') <> ''
           and exists (select 1 from public.model_versions mv where mv.policy_set_id = public.default_policy_set() and mv.status = 'active');
  why := case when not s.ai_enabled then 'disabled' when coalesce(trim(p_description), '') = '' then 'no_description' when not ai_on then 'no_active_model' end;
  st := case when ai_on and s.ai_routing_enabled then 'ai_pending' else 'scope_review' end;
  insert into public.requests(policy_id, title, description, proposed_text, initiator_id, initiator_name, initiator_role, initiator_kind, status, ai_status)
    values (p_policy, trim(p_title), p_description, nullif(trim(coalesce(p_proposed,'')),''), me.id, coalesce(me.full_name, me.email), me.role, kind,
            st, case when ai_on then 'pending' else 'skipped' end) returning id into rid;
  insert into public.request_revisions(request_id, revision, kind, title, description, proposed_text, edited_by, edited_by_name)
    values (rid, 0, 'initial', trim(p_title), p_description, nullif(trim(coalesce(p_proposed,'')),''), me.id, coalesce(me.full_name, me.email));
  insert into public.request_questions(request_id, position, question) values (rid, 1, trim(p_question)) returning id into qid;
  if me.role in ('student','faculty','executive') and p_stance in ('yes','no') and coalesce(array_length(p_tags,1),0) between 1 and 4 then
    insert into public.responses(question_id, request_id, user_id, role, stance, tags, reasoning) values (qid, rid, me.id, me.role, p_stance, p_tags, p_reasoning);
  end if;
  perform public.log_event(rid, 'submitted', jsonb_build_object('by', coalesce(me.full_name, me.email), 'role', me.role));
  if not ai_on then perform public.log_event(rid, 'ai_skipped', jsonb_build_object('reason', why)); end if;
  return rid;
end $$;

-- ---------------------------------------------------------------- AI triage result (service role only)
-- One place that logs the two bandit decisions (also used when an Ambiguous request is resolved as Policy and the decision is made later).
create or replace function public._log_bandit(p_request uuid, p_prediction uuid, p_set uuid, p_version uuid, p_category text, b jsonb) returns void
  language plpgsql security definer set search_path = public as $$
declare s public.governance_settings; expl numeric := (b->>'exploration')::numeric; ctx double precision[]; sug jsonb := nullif(b->'suggestion', 'null'::jsonb); tra jsonb := b->'transparency';
begin
  select * into s from public.governance_settings where id = 1;
  if expl > s.exploration then raise exception 'Exploration % exceeds the allowed %', expl, s.exploration; end if;
  ctx := array(select (jsonb_array_elements_text(b->'context'))::double precision);
  if tra->>'depth' not in ('none','top1','top3','top5') then raise exception 'Unknown explanation depth'; end if;
  if sug is not null then
    if not exists (select 1 from public.tag_vocabulary where tag_id = sug->>'tag_id' and category_id = p_category and active) then
      raise exception 'Suggested tag is not in the vocabulary for category %', p_category; end if;
    insert into public.rl_interactions(request_id, prediction_id, policy_set_id, model_version_id, component, action_id, eligible_arms, propensity, exploration, context)
      values (p_request, p_prediction, p_set, p_version, 'suggestion', sug->>'tag_id', array(select jsonb_array_elements_text(sug->'eligible_arms')), (sug->>'propensity')::numeric, expl, ctx);
  end if;
  insert into public.rl_interactions(request_id, prediction_id, policy_set_id, model_version_id, component, action_id, eligible_arms, propensity, exploration, context)
    values (p_request, p_prediction, p_set, p_version, 'transparency', tra->>'depth', array['none','top1','top3','top5'], (tra->>'propensity')::numeric, expl, ctx);
end $$;

create or replace function public.ai_save_prediction(p_request uuid, p_input_hash text, p_result jsonb) returns jsonb
  language plpgsql security definer set search_path = public as $$
declare r public.requests; mv public.model_versions; s public.governance_settings;
  m1 jsonb := p_result->'model1'; m2 jsonb := nullif(p_result->'model2', 'null'::jsonb); m3 jsonb := nullif(p_result->'model3', 'null'::jsonb); b jsonb := nullif(p_result->'bandit', 'null'::jsonb);
  cls text := m1->>'predicted_class'; route text := m1->>'routing'; cat text; new_status text; new_route text; pid uuid; attempt int;
  msg text; routing boolean;
begin
  select * into r from public.requests where id = p_request for update;
  if not found then raise exception 'Request not found'; end if;
  if r.ai_status <> 'pending' then raise exception 'Request is not awaiting AI triage (ai_status %)', r.ai_status; end if;
  select * into s from public.governance_settings where id = 1;
  routing := s.ai_routing_enabled and r.status = 'ai_pending';
  if p_input_hash is distinct from public.ai_input_hash(r.title, r.description) then raise exception 'The request text changed after it was read; prediction rejected'; end if;
  select * into mv from public.model_versions where policy_set_id = r.policy_set_id and status = 'active';
  if mv.id is null then raise exception 'No active model version for this policy set'; end if;
  if mv.freeze_hash is not null and (p_result->>'freeze_hash') is distinct from mv.freeze_hash then
    raise exception 'The prediction came from a model that is not the active version'; end if;
  if p_result ? 'title' or p_result ? 'description' then raise exception 'Raw request text must not be stored with a prediction'; end if;

  if cls = 'Policy' and route = 'continue_to_model2' then new_status := 'scope_review'; new_route := 'policy';
  elsif cls = 'Non-policy' and route = 'stop_with_explanation' then new_status := 'not_policy'; new_route := 'non_policy';
  elsif cls = 'Ambiguous' and route = 'route_to_admin_review' then new_status := 'ambiguous_review'; new_route := 'ambiguous';
  else raise exception 'Inconsistent routing: % / %', cls, route; end if;
  if not routing then new_status := r.status; end if;                        -- shadow mode: record the prediction, never move the request
  if b is not null and not routing then raise exception 'Bandit decisions are only logged in routing mode'; end if;
  if cls = 'Policy' and (m2 is null or m3 is null) then raise exception 'Policy result without Model 2 and Model 3 output'; end if;
  if cls = 'Non-policy' and (m2 is not null or m3 is not null or b is not null) then raise exception 'Non-policy result must stop after Model 1'; end if;
  if cls = 'Ambiguous' and (b is not null or (m2 is not null and not coalesce((p_result->>'advisory')::boolean, false))) then raise exception 'Ambiguous output must be advisory and carry no bandit decision'; end if;
  cat := m2->>'primary_category';
  if cat is not null and not exists (select 1 from public.policy_categories where category_id = cat) then raise exception 'Unknown category %', cat; end if;

  attempt := r.ai_attempts + 1;
  insert into public.model_predictions(request_id, attempt, policy_set_id, model_version_id, status, input_hash, truncated, m1_class, m1_probabilities, m1_routing, route_reason,
      m2_category, m2_confidence, m2_top3, m3_no_match, m3_provisions, advisory, explanation, result)
    values (p_request, attempt, r.policy_set_id, mv.id, 'ok', p_input_hash, (p_result->'input'->>'truncated')::boolean, cls, m1->'probabilities', route, m1->>'route_reason',
      cat, (m2->>'confidence')::numeric, case when m2 is null then null else array(select jsonb_array_elements_text(m2->'top3')) end,
      (m3->>'no_match')::boolean, m3->'provisions', coalesce((p_result->>'advisory')::boolean, false), p_result->'explanation', p_result)
    returning id into pid;

  if b is not null then perform public._log_bandit(p_request, pid, r.policy_set_id, mv.id, cat, b); end if;   -- Suggestion + Transparency decisions with propensities

  msg := case new_status
    when 'not_policy' then nullif(trim(coalesce(p_result->>'author_message', '')), '')
    else null end;
  update public.requests set status = new_status, ai_status = 'ok', ai_attempts = attempt, ai_route = new_route, ai_category = cat, current_prediction_id = pid,
    non_policy_reason = case when routing then msg end where id = p_request;
  perform public.log_event(p_request, 'ai_triage', jsonb_build_object('class', cls, 'route', route, 'reason', m1->>'route_reason', 'model_version', mv.version_label, 'attempt', attempt, 'routing', routing));
  if not routing then null;
  elsif new_status = 'not_policy' then
    perform public._notify(p_request, r.initiator_id, 'not_policy', coalesce(msg, 'Your request was not sent to voting because it does not look like a policy change. You can edit it and submit it again.'));
  elsif new_status = 'ambiguous_review' then
    perform public._notify(p_request, r.initiator_id, 'ambiguous', 'Your request needs a System Admin to decide whether it is a policy request before voting.');
  end if;
  return jsonb_build_object('status', new_status, 'route', new_route, 'prediction_id', pid, 'attempt', attempt, 'routing', routing);
end $$;

-- The service failed or timed out: nothing is lost, the request continues on the manual path.
create or replace function public.ai_mark_failed(p_request uuid, p_error text) returns void language plpgsql security definer set search_path = public as $$
declare r public.requests; attempt int;
begin
  select * into r from public.requests where id = p_request for update;
  if not found or r.ai_status <> 'pending' then return; end if;
  attempt := r.ai_attempts + 1;
  insert into public.model_predictions(request_id, attempt, policy_set_id, status, error) values (p_request, attempt, r.policy_set_id, 'failed', left(coalesce(p_error, 'unknown'), 300));
  update public.requests set status = case when status = 'ai_pending' then 'scope_review' else status end, ai_status = 'failed', ai_attempts = attempt where id = p_request;
  perform public.log_event(p_request, 'ai_failed', jsonb_build_object('error', left(coalesce(p_error, 'unknown'), 120), 'attempt', attempt));
end $$;

-- Requests whose AI triage never finished (service down) move to the manual path after the configured minutes.
create or replace function public.ai_sweep_pending() returns integer language plpgsql security definer set search_path = public as $$
declare s public.governance_settings; n integer := 0; x record;
begin
  -- allowed: the scheduler (pg_cron runs as the database owner, no JWT), the service role, or a System Admin
  if session_user not in ('postgres', 'supabase_admin') and coalesce(auth.role(), '') <> 'service_role' and public.my_role() is distinct from 'admin' then raise exception 'Not allowed'; end if;
  select * into s from public.governance_settings where id = 1;
  for x in select id from public.requests where ai_status = 'pending' and created_at < now() - make_interval(mins => s.ai_pending_minutes) loop
    perform public.ai_mark_failed(x.id, 'timeout'); n := n + 1;
  end loop;
  return n;
end $$;

-- Admin can send a failed request back through the AI once the service is healthy again.
create or replace function public.admin_ai_retry(p_request uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() <> 'admin' then raise exception 'Only the System Admin can retry AI triage'; end if;
  update public.requests set status = case when (select ai_routing_enabled from public.governance_settings where id = 1) then 'ai_pending' else status end, ai_status = 'pending'
    where id = p_request and status = 'scope_review' and ai_status = 'failed';
  if not found then raise exception 'Only a request on the manual path after an AI failure can be retried'; end if;
  perform public.log_event(p_request, 'ai_retry', '{}');
end $$;

-- ---------------------------------------------------------------- Non-policy: the author may edit and resubmit (the model runs again on the new text)
create or replace function public.resubmit_request(p_request uuid, p_title text, p_description text, p_proposed text) returns void
  language plpgsql security definer set search_path = public as $$
declare r public.requests; s public.governance_settings; nm text := public.my_name(); rev int; used int;
begin
  select * into r from public.requests where id = p_request for update;
  if not found or r.initiator_id <> auth.uid() then raise exception 'Request not found'; end if;
  if r.status <> 'not_policy' then raise exception 'Only a request that was stopped as Non-policy can be edited and resubmitted'; end if;
  if coalesce(trim(p_title), '') = '' or coalesce(trim(p_description), '') = '' then raise exception 'A title and a description are required'; end if;
  if trim(p_title) = r.title and trim(p_description) = coalesce(trim(r.description), '') then raise exception 'Change the text before resubmitting'; end if;
  select * into s from public.governance_settings where id = 1;
  select count(*) into used from public.request_revisions where request_id = p_request and kind = 'author_resubmit';
  if used >= s.max_resubmissions then raise exception 'Resubmission limit reached; contact the System Admin'; end if;
  select coalesce(max(revision), 0) + 1 into rev from public.request_revisions where request_id = p_request;
  insert into public.request_revisions(request_id, revision, kind, title, description, proposed_text, edited_by, edited_by_name)
    values (p_request, rev, 'author_resubmit', trim(p_title), p_description, nullif(trim(coalesce(p_proposed, r.proposed_text, '')), ''), auth.uid(), nm);
  update public.requests set title = trim(p_title), description = p_description, proposed_text = nullif(trim(coalesce(p_proposed, r.proposed_text, '')), ''),
    status = 'ai_pending', ai_status = 'pending', ai_route = null, non_policy_reason = null where id = p_request;   -- only reachable in routing mode (status not_policy)
  perform public.log_event(p_request, 'resubmitted', jsonb_build_object('revision', rev));
end $$;

-- ---------------------------------------------------------------- System Admin review of a Policy request: grammar and spelling only, may flag, then voting
create or replace function public.admin_pass_policy(p_request uuid, p_new_title text default null, p_new_description text default null,
  p_new_proposed text default null, p_flag_reason text default null) returns void language plpgsql security definer set search_path = public as $$
declare r public.requests; s public.governance_settings; nm text := public.my_name(); edited boolean := false; flagged boolean;
  t text; d text; pr text; rev int; rid uuid;
begin
  if public.my_role() <> 'admin' then raise exception 'Only the System Admin can review a request'; end if;
  select * into r from public.requests where id = p_request for update;
  if not found then raise exception 'Request not found'; end if;
  if r.status <> 'scope_review' then raise exception 'Request is not awaiting policy review'; end if;
  select * into s from public.governance_settings where id = 1;
  t := coalesce(nullif(trim(p_new_title), ''), r.title); d := coalesce(nullif(trim(p_new_description), ''), r.description); pr := coalesce(nullif(trim(p_new_proposed), ''), r.proposed_text);
  if t is distinct from r.title or d is distinct from r.description or pr is distinct from r.proposed_text then
    if not public._grammar_only(r.title, t) or not public._grammar_only(r.description, d) or not public._grammar_only(r.proposed_text, pr) then
      raise exception 'The System Admin may only correct spelling and grammar, not rewrite the request'; end if;
    select coalesce(max(revision), 0) + 1 into rev from public.request_revisions where request_id = p_request;
    insert into public.request_revisions(request_id, revision, kind, title, description, proposed_text, edited_by, edited_by_name, note)
      values (p_request, rev, 'admin_grammar', t, d, pr, auth.uid(), nm, 'spelling and grammar corrections; the model is not re-run');
    update public.requests set title = t, description = d, proposed_text = pr, text_edited_by_admin = true where id = p_request;   -- the prediction is NOT re-run
    edited := true;
    perform public._notify(p_request, r.initiator_id, 'grammar_edit', 'The System Admin corrected spelling or grammar in your request. Your original text is kept and you can still view it.');
  end if;
  flagged := coalesce(trim(p_flag_reason), '') <> '';
  insert into public.admin_reviews(request_id, review_type, reviewer_id, reviewer_name, grammar_edit_made, flag_raised, flag_reason, verified_label_candidate)
    values (p_request, 'policy_review', auth.uid(), nm, edited, flagged, case when flagged then trim(p_flag_reason) end, flagged) returning id into rid;
  if flagged then   -- a flag never blocks voting, voters never see it, the author is told
    perform public._notify(p_request, r.initiator_id, 'flag', 'The System Admin raised a concern about this request: ' || trim(p_flag_reason));
  end if;
  update public.requests set status = 'voting', scope_reviewed_by_name = nm, scope_reviewed_at = now(), voting_opens_at = now(),
    voting_closes_at = now() + make_interval(days => s.voting_days) where id = p_request;
  perform public.log_event(p_request, 'scope_passed', jsonb_build_object('by', nm, 'grammar_edit', edited));
  perform public.log_event(p_request, 'voting_opened', '{}');
end $$;

-- ---------------------------------------------------------------- System Admin resolves an Ambiguous request
create or replace function public.admin_resolve_ambiguous(p_request uuid, p_resolution text, p_reasoning text, p_ambiguous_reason text default null) returns void
  language plpgsql security definer set search_path = public as $$
declare r public.requests; s public.governance_settings; nm text := public.my_name();
begin
  if public.my_role() <> 'admin' then raise exception 'Only the System Admin can resolve an Ambiguous request'; end if;
  if p_resolution not in ('Policy','Non-policy') then raise exception 'Resolve as Policy or Non-policy'; end if;
  if length(coalesce(trim(p_reasoning), '')) < 10 then raise exception 'Written reasoning is required'; end if;
  select * into r from public.requests where id = p_request for update;
  if not found then raise exception 'Request not found'; end if;
  if r.status <> 'ambiguous_review' then raise exception 'Request is not awaiting an Ambiguous review'; end if;
  select * into s from public.governance_settings where id = 1;
  insert into public.admin_reviews(request_id, review_type, reviewer_id, reviewer_name, ambiguous_resolution, ambiguous_reason, reasoning, verified_label_candidate)
    values (p_request, 'ambiguous_review', auth.uid(), nm, p_resolution, nullif(trim(p_ambiguous_reason), ''), trim(p_reasoning), true);
  if p_resolution = 'Policy' then
    update public.requests set status = 'voting', ambiguous_resolution = 'Policy', scope_reviewed_by_name = nm, scope_reviewed_at = now(), voting_opens_at = now(),
      voting_closes_at = now() + make_interval(days => s.voting_days) where id = p_request;
    perform public.log_event(p_request, 'ambiguous_resolved', jsonb_build_object('by', nm, 'resolution', 'Policy'));
    perform public.log_event(p_request, 'voting_opened', '{}');
  else
    update public.requests set status = 'not_policy', ambiguous_resolution = 'Non-policy', non_policy_reason = trim(p_reasoning) where id = p_request;
    perform public.log_event(p_request, 'ambiguous_resolved', jsonb_build_object('by', nm, 'resolution', 'Non-policy'));
    perform public._notify(p_request, r.initiator_id, 'not_policy', 'The System Admin decided this is not a policy request: ' || trim(p_reasoning) || ' You can edit it and submit it again.');
  end if;
end $$;

-- Legacy entry point kept for the existing app: passing goes through the new review; an AI-confirmed Policy request cannot be declined here.
create or replace function public.review_scope(p_request uuid, p_pass boolean, p_reason text) returns void language plpgsql security definer set search_path = public as $$
declare nm text := public.my_name(); r public.requests;
begin
  if public.my_role() <> 'admin' then raise exception 'Only Admin can review scope'; end if;
  if p_pass then perform public.admin_pass_policy(p_request); return; end if;
  select * into r from public.requests where id = p_request;
  -- only in routing mode: in shadow mode the AI is advisory and the Admin keeps every option the original app gave
  if r.ai_status = 'ok' and r.ai_route = 'policy' and (select ai_routing_enabled from public.governance_settings where id = 1) then
    raise exception 'An AI-confirmed Policy request cannot be declined at this stage; raise a flag instead'; end if;
  if coalesce(trim(p_reason),'') = '' then raise exception 'Give a reason for declining'; end if;
  update public.requests set status = 'declined', declined_stage = 'scope', decline_reason = p_reason, declined_by_name = nm, declined_at = now()
    where id = p_request and status = 'scope_review';
  if not found then raise exception 'Request is not awaiting scope review'; end if;
  perform public.log_event(p_request, 'scope_declined', jsonb_build_object('by', nm, 'reason', p_reason));
end $$;

-- ---------------------------------------------------------------- what the app shows for a request (no bandit internals for other people's requests)
create or replace function public.ai_get_prediction(p_request uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r public.requests; p public.model_predictions; mine boolean; sug public.rl_interactions; tra public.rl_interactions; res jsonb; notice text;
begin
  if not public.can_see_prediction(p_request) then raise exception 'Request not found'; end if;
  select * into r from public.requests where id = p_request;
  select * into p from public.model_predictions where id = r.current_prediction_id;
  mine := r.initiator_id = auth.uid();
  select pilot_notice into notice from (select notes as pilot_notice from public.model_versions where id = p.model_version_id) x;
  res := jsonb_build_object('request_status', r.status, 'ai_status', r.ai_status, 'ai_route', r.ai_route, 'text_edited_by_admin', r.text_edited_by_admin,
    'pilot_notice', notice, 'non_policy_reason', case when mine or public.my_role() = 'admin' then r.non_policy_reason end);
  if p.id is not null then
    res := res || jsonb_build_object('prediction', jsonb_build_object('id', p.id, 'class', p.m1_class, 'route_reason', p.route_reason, 'advisory', p.advisory,
      'category', p.m2_category, 'category_top3', p.m2_top3, 'no_match', p.m3_no_match, 'provisions', p.m3_provisions, 'truncated', p.truncated,
      'explanation', p.explanation, 'created_at', p.created_at));
  end if;
  if mine then
    select * into sug from public.rl_interactions where request_id = p_request and component = 'suggestion';
    select * into tra from public.rl_interactions where request_id = p_request and component = 'transparency';
    res := res || jsonb_build_object('author', jsonb_build_object(
      'suggestion', case when sug.id is null then null else jsonb_build_object('tag_id', sug.action_id,
         'tag_name', (select tag_name from public.tag_vocabulary where tag_id = sug.action_id), 'eligible_arms', sug.eligible_arms, 'response', sug.author_response) end,
      'transparency', case when tra.id is null then null else jsonb_build_object('depth', tra.action_id, 'response', tra.author_response) end));
  end if;
  return res;
end $$;

-- Work for the FastAPI worker: requests waiting for triage, and (routing mode) Ambiguous requests resolved as Policy that still need their bandit decisions.
create or replace function public.ai_work_queue(p_limit integer default 20) returns table (request_id uuid, kind text)
  language sql stable security definer set search_path = public as $$
  (select id, 'triage'::text from public.requests where ai_status = 'pending' order by created_at limit greatest(p_limit, 1))
  union all
  (select r.id, 'bandit'::text from public.requests r
    where (select ai_routing_enabled from public.governance_settings where id = 1) and r.ambiguous_resolution = 'Policy' and r.ai_category is not null
      and r.current_prediction_id is not null and not exists (select 1 from public.rl_interactions i where i.request_id = r.id)
    order by r.created_at limit greatest(p_limit, 1))
$$;

-- ---------------------------------------------------------------- grants: service-only functions are closed to every client role
do $$
declare f text;
begin
  foreach f in array array['ai_save_prediction(uuid,text,jsonb)', 'ai_mark_failed(uuid,text)', 'ai_work_queue(integer)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
  foreach f in array array['ai_sweep_pending()', 'admin_ai_retry(uuid)', 'resubmit_request(uuid,text,text,text)', 'admin_pass_policy(uuid,text,text,text,text)',
                           'admin_resolve_ambiguous(uuid,text,text,text)', 'ai_get_prediction(uuid)', 'review_scope(uuid,boolean,text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
  foreach f in array array['_log_bandit(uuid,uuid,uuid,uuid,text,jsonb)', '_notify(uuid,uuid,text,text)', 'ai_input_hash(text,text)', '_grammar_only(text,text)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
end $$;
