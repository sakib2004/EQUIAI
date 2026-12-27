-- EquiAI AI service telemetry. Additive migration; does not modify governance tables.
-- Apply through Supabase SQL Editor or Supabase CLI after migrations 001-005.

create table if not exists public.ai_predictions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  input_hash text not null,
  model_version text not null,
  freeze_hash text,
  result jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists ai_predictions_user_created_idx
  on public.ai_predictions(user_id, created_at desc);

create table if not exists public.bandit_interactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  policy_set_id uuid,
  agent text not null check (agent in ('suggestion','transparency')),
  context_hash text not null,
  context_vector jsonb,
  eligible_arms jsonb not null,
  chosen_action text not null,
  propensity numeric not null check (propensity > 0 and propensity <= 1),
  reward numeric,
  reward_source text check (reward_source is null or reward_source = 'author'),
  model_version text not null,
  created_at timestamptz not null default now(),
  constraint bandit_reward_author_only check (reward is null or reward_source = 'author')
);
create index if not exists bandit_interactions_user_created_idx
  on public.bandit_interactions(user_id, created_at desc);
create index if not exists bandit_interactions_policy_agent_idx
  on public.bandit_interactions(policy_set_id, agent, created_at desc);

alter table public.ai_predictions enable row level security;
alter table public.bandit_interactions enable row level security;

-- No direct client policies are intentionally created. The AI backend writes
-- using its server-only service-role key after validating the Supabase user token.
-- Admin reporting/read policies can be added separately after access requirements are defined.
revoke all on public.ai_predictions from anon, authenticated;
revoke all on public.bandit_interactions from anon, authenticated;
grant all on public.ai_predictions to service_role;
grant all on public.bandit_interactions to service_role;
