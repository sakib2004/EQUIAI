-- 011: Correct ZIP governance weights and require each eligible voting group to reach quorum
-- Run after migrations 001-010 in Supabase SQL Editor. Safe to re-run.

-- The ZIP defines Student-initiated weights as Student 40%, Faculty 30%, Executive 30%.
-- The original schema defaults accidentally assigned the 40% to Executive.
alter table public.governance_settings
  alter column w_student_exec set default 0.30,
  alter column w_student_fac set default 0.30,
  alter column w_student_stu set default 0.40,
  alter column w_staff_exec set default 0.50,
  alter column w_staff_fac set default 0.50;

update public.governance_settings
set participation_floor = 0.50,
    threshold = 0.60,
    w_student_exec = 0.30,
    w_student_fac = 0.30,
    w_student_stu = 0.40,
    w_staff_exec = 0.50,
    w_staff_fac = 0.50
where id = 1;

-- Keep the ZIP weights and score calculation, but do not close voting while a required
-- group has not yet reached its own 50% participation floor.
-- Student initiator: all three groups are required.
-- Faculty/Executive initiator: Faculty and Executive are required; Students are not.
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
  select id into q
    from public.request_questions
    where request_id = p_request
    order by position
    limit 1;

  if r.initiator_kind = 'student' then
    w := jsonb_build_object(
      'executive', s.w_student_exec,
      'faculty', s.w_student_fac,
      'student', s.w_student_stu
    );
  else
    w := jsonb_build_object(
      'executive', s.w_staff_exec,
      'faculty', s.w_staff_fac
    );
  end if;

  foreach g in array array['executive', 'faculty', 'student'] loop
    if not (w ? g) then
      groups := groups || jsonb_build_object(g, jsonb_build_object('required', false));
      continue;
    end if;

    wt := (w->>g)::numeric;

    select count(*) filter (where stance = 'yes'), count(*)
      into n_yes, n
      from public.responses
      where question_id = q and role = g;

    select count(*) into sz
      from public.profiles
      where role = g;

    part := case when sz > 0 then n::numeric / sz else 0 end;
    met := sz > 0 and n > 0 and part >= s.participation_floor;
    share := case when n > 0 then n_yes::numeric / n else 0 end;

    if not met then
      all_groups_floor_met := false;
    else
      score := score + wt * share;
    end if;

    groups := groups || jsonb_build_object(
      g,
      jsonb_build_object(
        'required', true,
        'weight', wt,
        'yes', n_yes,
        'responders', n,
        'size', sz,
        'participation', round(part, 3),
        'floor_met', met,
        'share', round(share, 3),
        'points', round(wt * share * 100, 1),
        'counted', case when met then round(wt * share * 100, 1) else 0 end
      )
    );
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
end
$$;

-- Reopen older threshold_met requests if the corrected tally says the new group quorum
-- or weighted trigger has not actually been satisfied. Give voters a fresh voting window.
do $$
declare
  x record;
  days_to_vote integer;
begin
  select voting_days into days_to_vote from public.governance_settings where id = 1;
  for x in
    select r.id
    from public.requests r
    where r.status = 'threshold_met'
      and not coalesce((public._tally(r.id)->>'threshold_met')::boolean, false)
  loop
    update public.requests
    set status = 'voting',
        threshold_met_at = null,
        voting_closes_at = now() + make_interval(days => days_to_vote)
    where id = x.id;

    insert into public.audit_log(request_id, actor_id, action, detail)
    values (
      x.id,
      null,
      'voting_reopened_for_quorum',
      jsonb_build_object('reason', 'Voting reopened because the corrected group quorum or weighted threshold was not satisfied.')
    );
  end loop;
end
$$;

-- evaluate_threshold() and cast_vote() already call _tally(), so they now keep voting
-- open until every required group reaches quorum and the weighted score is >= 60%.
