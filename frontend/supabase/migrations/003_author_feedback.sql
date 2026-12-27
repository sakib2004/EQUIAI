-- EquiAI – Author feedback & rewards (Pipeline step 5)
-- Author-only signals on anonymized responses for a request they initiated.

create table if not exists public.author_feedback (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests(id) on delete cascade,
  response_id uuid not null references public.responses(id) on delete cascade,
  author_id uuid not null references public.profiles(id),
  aspect text not null check (aspect in ('stance', 'explanation', 'tags', 'overall')),
  action text not null check (action in ('accept', 'ignore', 'replace', 'not_helpful', 'confirmed')),
  reward numeric not null,
  note text,
  created_at timestamptz not null default now(),
  unique (request_id, response_id, author_id, aspect)
);

create index if not exists author_feedback_request_idx on public.author_feedback(request_id);
create index if not exists author_feedback_author_idx on public.author_feedback(author_id);

alter table public.author_feedback enable row level security;

drop policy if exists author_feedback_read on public.author_feedback;
create policy author_feedback_read on public.author_feedback
  for select to authenticated
  using (
    author_id = auth.uid()
    or public.my_role() in ('admin', 'executive')
  );

-- Reward mapping (author-only)
-- confirmed / accept => +1
-- ignore / replace   =>  0
-- not_helpful        => -1

create or replace function public.submit_author_feedback(
  p_request uuid,
  p_response uuid,
  p_aspect text,
  p_action text,
  p_note text default null
) returns numeric
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  initiator uuid;
  rw numeric;
begin
  if me is null then raise exception 'Not signed in'; end if;
  if p_aspect not in ('stance', 'explanation', 'tags', 'overall') then
    raise exception 'Invalid aspect';
  end if;
  if p_action not in ('accept', 'ignore', 'replace', 'not_helpful', 'confirmed') then
    raise exception 'Invalid action';
  end if;

  select initiator_id into initiator from public.requests where id = p_request;
  if initiator is null then raise exception 'Request not found'; end if;
  if initiator <> me and public.my_role() <> 'admin' then
    raise exception 'Only the request author can submit feedback';
  end if;

  -- Ensure response belongs to request
  if not exists (select 1 from public.responses where id = p_response and request_id = p_request) then
    raise exception 'Response not on this request';
  end if;

  rw := case p_action
    when 'accept' then 1
    when 'confirmed' then 1
    when 'ignore' then 0
    when 'replace' then 0
    when 'not_helpful' then -1
    else 0
  end;

  insert into public.author_feedback(request_id, response_id, author_id, aspect, action, reward, note)
  values (p_request, p_response, me, p_aspect, p_action, rw, nullif(trim(coalesce(p_note, '')), ''))
  on conflict (request_id, response_id, author_id, aspect) do update set
    action = excluded.action,
    reward = excluded.reward,
    note = excluded.note,
    created_at = now();

  return rw;
end $$;

create or replace function public.list_author_feedback(p_request uuid)
returns table (
  id uuid,
  response_id uuid,
  aspect text,
  action text,
  reward numeric,
  note text,
  created_at timestamptz
)
language plpgsql security definer set search_path = public as $$
begin
  if not exists (
    select 1 from public.requests r
    where r.id = p_request
      and (r.initiator_id = auth.uid() or public.my_role() in ('admin', 'executive'))
  ) then
    raise exception 'Not allowed';
  end if;
  return query
    select f.id, f.response_id, f.aspect, f.action, f.reward, f.note, f.created_at
    from public.author_feedback f
    where f.request_id = p_request
    order by f.created_at desc;
end $$;

create or replace function public.author_feedback_summary(p_request uuid)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  total numeric;
  n int;
begin
  if not exists (
    select 1 from public.requests r
    where r.id = p_request
      and (r.initiator_id = auth.uid() or public.my_role() in ('admin', 'executive'))
  ) then
    return '{}'::jsonb;
  end if;
  select coalesce(sum(reward), 0), count(*) into total, n
  from public.author_feedback where request_id = p_request;
  return jsonb_build_object(
    'total_reward', total,
    'feedback_count', n,
    'avg_reward', case when n > 0 then round(total / n, 3) else 0 end
  );
end $$;

grant execute on function public.submit_author_feedback(uuid, uuid, text, text, text) to authenticated;
grant execute on function public.list_author_feedback(uuid) to authenticated;
grant execute on function public.author_feedback_summary(uuid) to authenticated;
