-- =====================================================================
-- EquiAI – production schema (Supabase / Postgres). Safe to re-run.
-- Run in: Supabase Dashboard → SQL Editor. Then run seed_policies.sql.
-- If you already have a trigger that creates profiles on signup, drop it first
-- (this file installs its own: on_auth_user_created).
-- =====================================================================

-- ---------- profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text, full_name text,
  role text not null default 'student',
  created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists full_name text;
alter table public.profiles add column if not exists created_at timestamptz not null default now();
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('student','faculty','executive','admin'));

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, email, full_name, role)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)), 'student')
  on conflict (id) do update set email = excluded.email;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
insert into public.profiles(id, email, full_name, role)
  select id, email, coalesce(raw_user_meta_data->>'full_name', split_part(email,'@',1)), 'student' from auth.users
  on conflict (id) do nothing;

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$ select role from public.profiles where id = auth.uid() $$;
create or replace function public.my_name() returns text
language sql stable security definer set search_path = public as $$ select coalesce(full_name, email) from public.profiles where id = auth.uid() $$;

-- ---------- governance rules (single row, editable by DB admin) ----------
create table if not exists public.governance_settings (
  id int primary key default 1 check (id = 1),
  participation_floor numeric not null default 0.50,   -- a group counts only if responders / group size >= floor
  threshold numeric not null default 0.60,             -- weighted support that triggers admin review
  voting_days int not null default 7,
  w_student_exec numeric not null default 0.30, w_student_fac numeric not null default 0.30, w_student_stu numeric not null default 0.40,
  w_staff_exec numeric not null default 0.50,  w_staff_fac numeric not null default 0.50
);
insert into public.governance_settings(id) values (1) on conflict (id) do nothing;

-- ---------- policies ----------
create table if not exists public.policies (
  id uuid primary key default gen_random_uuid(),
  code text unique not null, name text not null, source_doc text, section text, body text not null,
  current_version int not null default 1, updated_at timestamptz not null default now()
);
create table if not exists public.policy_versions (
  id uuid primary key default gen_random_uuid(),
  policy_id uuid not null references public.policies(id) on delete cascade,
  version int not null, body text not null, change_summary text, request_id uuid,
  effective_at timestamptz not null default now(), notified_count int not null default 0, created_at timestamptz not null default now(),
  unique (policy_id, version)
);

-- ---------- requests ----------
create table if not exists public.requests (
  id uuid primary key default gen_random_uuid(),
  policy_id uuid not null references public.policies(id),
  title text not null, description text, proposed_text text,
  initiator_id uuid not null references public.profiles(id),
  initiator_name text, initiator_role text not null,
  initiator_kind text not null check (initiator_kind in ('student','executive_body_or_faculty')),
  status text not null default 'scope_review'
    check (status in ('scope_review','voting','threshold_met','exec_review','ready_to_publish','live','declined','closed')),
  created_at timestamptz not null default now(),
  scope_reviewed_by_name text, scope_reviewed_at timestamptz,
  voting_opens_at timestamptz, voting_closes_at timestamptz, threshold_met_at timestamptz,
  admin_decided_by_name text, admin_decided_at timestamptz, admin_note text,
  exec_decided_by_name text, exec_decided_at timestamptz, exec_decision text, exec_minutes text, exec_meeting_at timestamptz,
  decline_reason text, declined_stage text, declined_by_name text, declined_at timestamptz,
  published_version int, effective_at timestamptz
);
create table if not exists public.request_questions (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests(id) on delete cascade,
  position int not null default 1, question text not null, unique (request_id, position)
);
create table if not exists public.responses (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.request_questions(id) on delete cascade,
  request_id uuid not null references public.requests(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  role text not null, stance text not null check (stance in ('yes','no')),
  tags text[] not null, reasoning text, created_at timestamptz not null default now(),
  unique (question_id, user_id)
);
create table if not exists public.response_explanations (   -- written by the EquiAI classifier service (service role)
  id uuid primary key default gen_random_uuid(),
  response_id uuid not null references public.responses(id) on delete cascade,
  method text not null check (method in ('shap','lime')), model_version text,
  phrase_scores jsonb not null default '[]', created_at timestamptz not null default now()
);
create table if not exists public.audit_log (
  id bigserial primary key,
  request_id uuid references public.requests(id) on delete cascade,
  actor_id uuid, action text not null, detail jsonb not null default '{}', created_at timestamptz not null default now()
);

-- ---------- visibility ----------
create or replace function public.can_see_request(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.requests r where r.id = p and (
    public.my_role() in ('admin','executive','faculty') or r.initiator_id = auth.uid()
    or (public.my_role() = 'student' and r.initiator_role <> 'executive')))
$$;

-- ---------- RLS: read-only from clients; all writes go through the functions below ----------
alter table public.profiles enable row level security;
alter table public.governance_settings enable row level security;
alter table public.policies enable row level security;
alter table public.policy_versions enable row level security;
alter table public.requests enable row level security;
alter table public.request_questions enable row level security;
alter table public.responses enable row level security;
alter table public.response_explanations enable row level security;
alter table public.audit_log enable row level security;

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (id = auth.uid() or public.my_role() = 'admin');
drop policy if exists settings_read on public.governance_settings;
create policy settings_read on public.governance_settings for select to authenticated using (true);
drop policy if exists policies_read on public.policies;
create policy policies_read on public.policies for select to authenticated using (true);
drop policy if exists versions_read on public.policy_versions;
create policy versions_read on public.policy_versions for select to authenticated using (true);
drop policy if exists requests_read on public.requests;
create policy requests_read on public.requests for select to authenticated using (public.can_see_request(id));
drop policy if exists questions_read on public.request_questions;
create policy questions_read on public.request_questions for select to authenticated using (public.can_see_request(request_id));
drop policy if exists responses_own on public.responses;
create policy responses_own on public.responses for select to authenticated using (user_id = auth.uid());
drop policy if exists explanations_read on public.response_explanations;
create policy explanations_read on public.response_explanations for select to authenticated
  using (exists (select 1 from public.responses r where r.id = response_id and public.can_see_request(r.request_id)));

-- ---------- internal helpers ----------
create or replace function public.log_event(p_request uuid, p_action text, p_detail jsonb default '{}')
returns void language sql security definer set search_path = public as $$
  insert into public.audit_log(request_id, actor_id, action, detail) values (p_request, auth.uid(), p_action, coalesce(p_detail,'{}')) $$;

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

create or replace function public.evaluate_threshold(p_request uuid) returns void
language plpgsql security definer set search_path = public as $$
declare t jsonb;
begin
  t := public._tally(p_request);
  if (t->>'threshold_met')::boolean then
    update public.requests set status = 'threshold_met', threshold_met_at = now() where id = p_request and status = 'voting';
    if found then perform public.log_event(p_request, 'threshold_met', jsonb_build_object('weighted_pct', t->>'weighted_pct')); end if;
  end if;
end $$;
revoke all on function public.log_event(uuid, text, jsonb), public._tally(uuid), public.evaluate_threshold(uuid) from public, anon, authenticated;

-- ---------- public API (called with supabase.rpc) ----------
create or replace function public.request_tally(p_request uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.can_see_request(p_request) then raise exception 'Request not found'; end if;
  return public._tally(p_request);
end $$;

create or replace function public.create_request(p_policy uuid, p_title text, p_description text, p_proposed text, p_question text,
  p_stance text, p_tags text[], p_reasoning text) returns uuid
language plpgsql security definer set search_path = public as $$
declare me public.profiles; rid uuid; qid uuid; kind text;
begin
  select * into me from public.profiles where id = auth.uid();
  if me.id is null then raise exception 'Not signed in'; end if;
  if coalesce(trim(p_title),'') = '' or coalesce(trim(p_question),'') = '' then raise exception 'A name and a yes/no question are required'; end if;
  if not exists (select 1 from public.policies where id = p_policy) then raise exception 'Choose a policy'; end if;
  kind := case when me.role = 'student' then 'student' else 'executive_body_or_faculty' end;
  insert into public.requests(policy_id, title, description, proposed_text, initiator_id, initiator_name, initiator_role, initiator_kind)
    values (p_policy, trim(p_title), p_description, nullif(trim(coalesce(p_proposed,'')),''), me.id, coalesce(me.full_name, me.email), me.role, kind) returning id into rid;
  insert into public.request_questions(request_id, position, question) values (rid, 1, trim(p_question)) returning id into qid;
  if me.role in ('student','faculty','executive') and p_stance in ('yes','no') and coalesce(array_length(p_tags,1),0) between 1 and 4 then
    insert into public.responses(question_id, request_id, user_id, role, stance, tags, reasoning) values (qid, rid, me.id, me.role, p_stance, p_tags, p_reasoning);
  end if;
  perform public.log_event(rid, 'submitted', jsonb_build_object('by', coalesce(me.full_name, me.email), 'role', me.role));
  return rid;
end $$;

create or replace function public.review_scope(p_request uuid, p_pass boolean, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare s public.governance_settings; nm text := public.my_name();
begin
  if public.my_role() <> 'admin' then raise exception 'Only Admin can review scope'; end if;
  select * into s from public.governance_settings where id = 1;
  if p_pass then
    update public.requests set status = 'voting', scope_reviewed_by_name = nm, scope_reviewed_at = now(), voting_opens_at = now(),
      voting_closes_at = now() + make_interval(days => s.voting_days) where id = p_request and status = 'scope_review';
    if not found then raise exception 'Request is not awaiting scope review'; end if;
    perform public.log_event(p_request, 'scope_passed', jsonb_build_object('by', nm));
    perform public.log_event(p_request, 'voting_opened', '{}');
  else
    if coalesce(trim(p_reason),'') = '' then raise exception 'Give a reason for declining'; end if;
    update public.requests set status = 'declined', declined_stage = 'scope', decline_reason = p_reason, declined_by_name = nm, declined_at = now()
      where id = p_request and status = 'scope_review';
    if not found then raise exception 'Request is not awaiting scope review'; end if;
    perform public.log_event(p_request, 'scope_declined', jsonb_build_object('by', nm, 'reason', p_reason));
  end if;
end $$;

create or replace function public.cast_vote(p_question uuid, p_stance text, p_tags text[], p_reasoning text) returns void
language plpgsql security definer set search_path = public as $$
declare me public.profiles; r public.requests; qr public.request_questions;
  vocab text[] := array['cost','fairness','feasibility','academic_integrity','student_wellbeing','flexibility','workload','enforcement','clarity','safety'];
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
  if coalesce(array_length(p_tags,1),0) not between 1 and 4 or not (p_tags <@ vocab) then raise exception 'Choose 1 to 4 reason tags'; end if;
  insert into public.responses(question_id, request_id, user_id, role, stance, tags, reasoning)
    values (p_question, r.id, me.id, me.role, p_stance, p_tags, nullif(trim(coalesce(p_reasoning,'')),''))
    on conflict (question_id, user_id) do update set stance = excluded.stance, tags = excluded.tags, reasoning = excluded.reasoning, role = excluded.role, created_at = now();
  perform public.evaluate_threshold(r.id);
end $$;

create or replace function public.admin_decide(p_request uuid, p_approve boolean, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare nm text := public.my_name();
begin
  if public.my_role() <> 'admin' then raise exception 'Only Admin can decide here'; end if;
  if p_approve then
    update public.requests set status = 'exec_review', admin_decided_by_name = nm, admin_decided_at = now(), admin_note = p_note
      where id = p_request and status = 'threshold_met';
    if not found then raise exception 'Request is not awaiting admin approval'; end if;
    perform public.log_event(p_request, 'admin_approved', jsonb_build_object('by', nm, 'note', p_note));
  else
    if coalesce(trim(p_note),'') = '' then raise exception 'Give a reason for declining'; end if;
    update public.requests set status = 'declined', declined_stage = 'admin', decline_reason = p_note, declined_by_name = nm, declined_at = now()
      where id = p_request and status = 'threshold_met';
    if not found then raise exception 'Request is not awaiting admin approval'; end if;
    perform public.log_event(p_request, 'admin_declined', jsonb_build_object('by', nm, 'reason', p_note));
  end if;
end $$;

create or replace function public.exec_decide(p_request uuid, p_approve boolean, p_minutes text, p_meeting timestamptz) returns void
language plpgsql security definer set search_path = public as $$
declare nm text := public.my_name();
begin
  if public.my_role() <> 'executive' then raise exception 'Only the Executive Committee can decide here'; end if;
  if coalesce(trim(p_minutes),'') = '' then raise exception 'Record the meeting minutes first'; end if;
  if p_approve then
    update public.requests set status = 'ready_to_publish', exec_decision = 'approved', exec_decided_by_name = nm, exec_decided_at = now(),
      exec_minutes = p_minutes, exec_meeting_at = coalesce(p_meeting, now()) where id = p_request and status = 'exec_review';
    if not found then raise exception 'Request is not in Executive Committee review'; end if;
    perform public.log_event(p_request, 'exec_approved', jsonb_build_object('by', nm));
  else
    update public.requests set status = 'declined', declined_stage = 'exec', exec_decision = 'declined', exec_decided_by_name = nm, exec_decided_at = now(),
      exec_minutes = p_minutes, exec_meeting_at = coalesce(p_meeting, now()), decline_reason = p_minutes, declined_by_name = nm, declined_at = now()
      where id = p_request and status = 'exec_review';
    if not found then raise exception 'Request is not in Executive Committee review'; end if;
    perform public.log_event(p_request, 'exec_declined', jsonb_build_object('by', nm));
  end if;
end $$;

create or replace function public.exec_revert(p_request uuid, p_comment text) returns void
language plpgsql security definer set search_path = public as $$
declare nm text := public.my_name();
begin
  if public.my_role() <> 'executive' then raise exception 'Only the Executive Committee can reverse a decision'; end if;
  update public.requests set status = 'threshold_met', exec_decision = null, exec_decided_by_name = null, exec_decided_at = null,
    exec_minutes = null, exec_meeting_at = null, admin_decided_by_name = null, admin_decided_at = null,
    decline_reason = null, declined_stage = null, declined_by_name = null, declined_at = null
    where id = p_request and (status = 'ready_to_publish' or (status = 'declined' and declined_stage = 'exec'));
  if not found then raise exception 'Only a recent Executive Committee decision can be reversed'; end if;
  perform public.log_event(p_request, 'exec_reverted', jsonb_build_object('by', nm, 'comment', p_comment));
end $$;

create or replace function public.publish_request(p_request uuid, p_effective timestamptz) returns int
language plpgsql security definer set search_path = public as $$
declare r public.requests; p public.policies; v int; n int; nm text := public.my_name();
begin
  if public.my_role() <> 'admin' then raise exception 'Only Admin can publish'; end if;
  select * into r from public.requests where id = p_request and status = 'ready_to_publish';
  if not found then raise exception 'Request is not ready to publish'; end if;
  select * into p from public.policies where id = r.policy_id for update;
  v := p.current_version + 1;
  select count(*) into n from public.profiles;
  insert into public.policy_versions(policy_id, version, body, change_summary, request_id, effective_at, notified_count)
    values (p.id, v, coalesce(r.proposed_text, p.body), r.title, r.id, coalesce(p_effective, now()), n);
  update public.policies set body = coalesce(r.proposed_text, p.body), current_version = v, updated_at = now() where id = p.id;
  update public.requests set status = 'live', published_version = v, effective_at = coalesce(p_effective, now()) where id = r.id;
  perform public.log_event(r.id, 'published', jsonb_build_object('by', nm, 'version', v));
  return v;
end $$;

create or replace function public.close_expired_votes() returns void
language plpgsql security definer set search_path = public as $$
declare x record;
begin
  for x in update public.requests set status = 'closed' where status = 'voting' and voting_closes_at < now() returning id loop
    perform public.log_event(x.id, 'voting_closed', '{}');
  end loop;
end $$;

create or replace function public.admin_set_role(target_email text, new_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() <> 'admin' then raise exception 'Only Admins can assign roles'; end if;
  if new_role not in ('student','faculty','executive','admin') then raise exception 'Unknown role'; end if;
  update public.profiles set role = new_role where lower(email) = lower(target_email);
  if not found then raise exception 'No user with that email'; end if;
end $$;

create or replace function public.request_responses(p_request uuid)
returns table (id uuid, role text, stance text, tags text[], reasoning text, created_at timestamptz, method text, model_version text, phrase_scores jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.can_see_request(p_request) then raise exception 'Request not found'; end if;
  return query
    select r.id, r.role, r.stance, r.tags, r.reasoning, r.created_at, e.method, e.model_version, e.phrase_scores
    from public.responses r
    left join lateral (select * from public.response_explanations x where x.response_id = r.id order by x.created_at desc limit 1) e on true
    where r.request_id = p_request order by r.created_at;
end $$;

create or replace function public.request_insights(p_request uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare q uuid; res jsonb;
begin
  if not public.can_see_request(p_request) then raise exception 'Request not found'; end if;
  select id into q from public.request_questions where request_id = p_request order by position limit 1;
  select jsonb_build_object(
    'student_yes', (select count(*) from public.responses where question_id = q and role = 'student' and stance = 'yes'),
    'student_n',   (select count(*) from public.responses where question_id = q and role = 'student'),
    'no_total',    (select count(*) from public.responses where question_id = q and stance = 'no'),
    'no_tag',      (select t from (select unnest(tags) t, count(*) c from public.responses where question_id = q and stance = 'no' group by 1 order by 2 desc, 1 limit 1) a),
    'no_tag_n',    (select c from (select unnest(tags) t, count(*) c from public.responses where question_id = q and stance = 'no' group by 1 order by 2 desc, 1 limit 1) a),
    'fac_n',       (select count(*) from public.responses where question_id = q and role = 'faculty'),
    'fac_tag',     (select t from (select unnest(tags) t, count(*) c from public.responses where question_id = q and role = 'faculty' group by 1 order by 2 desc, 1 limit 1) a),
    'fac_tag_n',   (select c from (select unnest(tags) t, count(*) c from public.responses where question_id = q and role = 'faculty' group by 1 order by 2 desc, 1 limit 1) a)
  ) into res;
  return res;
end $$;

create or replace function public.get_timeline(p_request uuid)
returns table (at timestamptz, actor_name text, actor_role text, action text, detail jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.can_see_request(p_request) then raise exception 'Request not found'; end if;
  return query select a.created_at, coalesce(p.full_name, p.email), p.role, a.action, a.detail
    from public.audit_log a left join public.profiles p on p.id = a.actor_id where a.request_id = p_request order by a.created_at, a.id;
end $$;

grant execute on function public.my_role(), public.my_name(), public.can_see_request(uuid), public.request_tally(uuid),
  public.create_request(uuid,text,text,text,text,text,text[],text), public.review_scope(uuid,boolean,text),
  public.cast_vote(uuid,text,text[],text), public.admin_decide(uuid,boolean,text), public.exec_decide(uuid,boolean,text,timestamptz),
  public.exec_revert(uuid,text), public.publish_request(uuid,timestamptz), public.close_expired_votes(),
  public.admin_set_role(text,text), public.request_responses(uuid), public.request_insights(uuid), public.get_timeline(uuid)
  to authenticated;

-- First admin (run once, with your own email):
--   update public.profiles set role = 'admin' where email = 'you@northsouth.edu';
