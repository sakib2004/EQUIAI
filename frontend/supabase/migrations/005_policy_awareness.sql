-- =====================================================================
-- EquiAI – policy awareness checks
-- When a user opens the app, they may be asked whether they know a policy.
-- Answers are stored for analytics / onboarding insight.
-- =====================================================================

create table if not exists public.policy_awareness (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  policy_id uuid not null references public.policies(id) on delete cascade,
  knows boolean not null,
  created_at timestamptz not null default now(),
  unique (user_id, policy_id)
);

create index if not exists policy_awareness_user_idx on public.policy_awareness (user_id);
create index if not exists policy_awareness_policy_idx on public.policy_awareness (policy_id);

alter table public.policy_awareness enable row level security;

drop policy if exists policy_awareness_select_own on public.policy_awareness;
create policy policy_awareness_select_own on public.policy_awareness
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists policy_awareness_insert_own on public.policy_awareness;
create policy policy_awareness_insert_own on public.policy_awareness
  for insert to authenticated
  with check (user_id = auth.uid());

-- Admins can read all awareness answers (for reporting)
drop policy if exists policy_awareness_admin_read on public.policy_awareness;
create policy policy_awareness_admin_read on public.policy_awareness
  for select to authenticated
  using (public.my_role() = 'admin');

-- Helper: pick one policy the current user has not answered yet (random)
create or replace function public.next_unanswered_policy()
returns setof public.policies
language sql
stable
security definer
set search_path = public
as $$
  select p.*
  from public.policies p
  where not exists (
    select 1 from public.policy_awareness a
    where a.policy_id = p.id and a.user_id = auth.uid()
  )
  order by random()
  limit 1;
$$;

revoke all on function public.next_unanswered_policy() from public, anon;
grant execute on function public.next_unanswered_policy() to authenticated;

-- Record an answer (idempotent: upsert so re-answer updates)
create or replace function public.record_policy_awareness(p_policy uuid, p_knows boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  if not exists (select 1 from public.policies where id = p_policy) then
    raise exception 'Policy not found';
  end if;

  insert into public.policy_awareness (user_id, policy_id, knows)
  values (auth.uid(), p_policy, p_knows)
  on conflict (user_id, policy_id)
  do update set knows = excluded.knows, created_at = now();
end;
$$;

revoke all on function public.record_policy_awareness(uuid, boolean) from public, anon;
grant execute on function public.record_policy_awareness(uuid, boolean) to authenticated;
