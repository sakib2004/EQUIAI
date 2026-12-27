-- 007: AI schema (EquiAI architecture v7).
-- Tables and security only; behaviour is in 008 (triage and Admin review) and 009 (learning, release gate, fairness, consent).
-- 006_ai_backend.sql (ai_predictions, bandit_interactions) is kept as it was applied: it is the phase-1 preview telemetry. The backend no longer writes to it;
-- model_predictions and rl_interactions below replace it, because they are linked to a request and to the author's own response.
-- Table names follow the architecture / research dataset: model_predictions, rl_interactions, model_versions, training_events,
-- tag_provenance, admin_reviews. Clients can READ through row-level security; every WRITE goes through an RPC.

-- ---------------------------------------------------------------- policy sets (learning, logs and model versions are scoped per set)
create table if not exists public.policy_sets (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  created_at timestamptz not null default now()
);
insert into public.policy_sets(code, name) values ('default', 'University policy set') on conflict (code) do nothing;

create or replace function public.default_policy_set() returns uuid language sql stable as
$$ select id from public.policy_sets where code = 'default' $$;

-- ---------------------------------------------------------------- settings used by the AI layer
alter table public.governance_settings
  add column if not exists ai_enabled boolean not null default true,
  -- false = SHADOW MODE: the AI runs in the background and attaches predictions, but every request keeps its normal status (the original app screens keep working).
  -- true  = ROUTING MODE: Non-policy stops, Ambiguous goes to Admin review, Policy goes to policy review. Turn on only when the app has screens for those states.
  add column if not exists ai_routing_enabled boolean not null default false,
  add column if not exists ai_pending_minutes integer not null default 15 check (ai_pending_minutes between 1 and 1440),
  add column if not exists max_resubmissions integer not null default 5 check (max_resubmissions between 0 and 50),
  add column if not exists exploration numeric not null default 0.10 check (exploration >= 0 and exploration <= 0.10),
  add column if not exists min_feedback_events integer not null default 150,
  add column if not exists min_verified_labels integer not null default 15,
  add column if not exists fairness_min_group_n integer not null default 10,
  add column if not exists fairness_gap numeric not null default 0.05;

-- ---------------------------------------------------------------- categories, provision mapping, tags
create table if not exists public.policy_categories (
  category_id text primary key check (category_id ~ '^C(0[1-9]|1[0-2])$'),
  name text not null
);

-- The 12 categories are a fixed taxonomy (Model 2 labels), so they ship with the schema.
insert into public.policy_categories(category_id, name) values
('C01','Academic Affairs'),('C02','Campus Safety, Security & Emergency Management'),('C03','Disciplinary Rules & Regulations'),
('C04','Environmental Sustainability & Animal Welfare'),('C05','Equity, Inclusion, Accessibility & Non-Discrimination'),
('C06','Grievance, Appeals & Institutional Redress'),('C07','Human Resources & Employment Relations'),
('C08','Library, Learning Resources & Digital Governance'),('C09','Physical & Psychological Wellbeing'),
('C10','Research, Innovation & Intellectual Property Rights'),('C11','Student Finance & Career Support'),
('C12','Student Life, Recreation & Community Engagement')
on conflict (category_id) do update set name = excluded.name;

alter table public.policies
  add column if not exists model_provision_id text unique,
  add column if not exists category_id text references public.policy_categories(category_id) deferrable initially deferred;

-- The model's provision ids (PRV-001..PRV-364) and categories (C01..C12) map one-to-one onto the app's catalogue:
-- CAPnnn <-> PRV-nnn and section "N. ..." <-> C0N (checked against the handover retriever: all 364 titles and statuses match).
update public.policies
   set model_provision_id = 'PRV-' || substr(code, 4),
       category_id = 'C' || lpad(split_part(section, '.', 1), 2, '0')
 where code ~ '^CAP[0-9]{3}$' and (model_provision_id is null or category_id is null);

-- Keep the mapping filled for any policy row that is inserted later (e.g. seed/policies.sql run after this migration).
create or replace function public._policy_model_ids() returns trigger language plpgsql as $$
begin
  if new.code ~ '^CAP[0-9]{3}$' then
    new.model_provision_id := coalesce(new.model_provision_id, 'PRV-' || substr(new.code, 4));
    new.category_id := coalesce(new.category_id, 'C' || lpad(split_part(new.section, '.', 1), 2, '0'));
  end if;
  return new;
end $$;
drop trigger if exists policies_model_ids on public.policies;
create trigger policies_model_ids before insert or update on public.policies for each row execute function public._policy_model_ids();

create table if not exists public.tag_vocabulary (
  tag_id text primary key check (tag_id ~ '^TG[0-9]{3}$'),
  tag_name text not null,
  category_id text not null references public.policy_categories(category_id),
  policy_set_id uuid not null default public.default_policy_set() references public.policy_sets(id),
  active boolean not null default true
);

-- ---------------------------------------------------------------- model versions (AI model versions; policy versions are separate)
create table if not exists public.model_versions (
  id uuid primary key default gen_random_uuid(),
  policy_set_id uuid not null default public.default_policy_set() references public.policy_sets(id),
  version_label text not null,
  freeze_hash text,
  embedding_model text,
  embedding_commit text,
  files_sha256 jsonb not null default '{}'::jsonb,
  status text not null default 'candidate' check (status in ('candidate','active','retired','rolled_back','rejected')),
  is_pilot_synthetic boolean not null default true,
  notes text,
  release_checks jsonb not null default '{}'::jsonb,
  previous_version_id uuid references public.model_versions(id),
  created_at timestamptz not null default now(),
  approved_by_name text,
  approved_at timestamptz,
  approval_reasoning text,
  unique (policy_set_id, version_label)
);
create unique index if not exists model_versions_one_active on public.model_versions(policy_set_id) where status = 'active';

-- ---------------------------------------------------------------- request fields for the AI workflow
alter table public.requests
  add column if not exists policy_set_id uuid default public.default_policy_set() references public.policy_sets(id),
  add column if not exists ai_status text not null default 'skipped' check (ai_status in ('pending','ok','failed','skipped')),
  add column if not exists ai_attempts integer not null default 0,
  add column if not exists ai_route text check (ai_route in ('policy','non_policy','ambiguous')),
  add column if not exists ai_category text references public.policy_categories(category_id),
  add column if not exists current_prediction_id uuid,
  add column if not exists non_policy_reason text,
  add column if not exists ambiguous_resolution text check (ambiguous_resolution in ('Policy','Non-policy')),
  add column if not exists text_edited_by_admin boolean not null default false;
update public.requests set policy_set_id = public.default_policy_set() where policy_set_id is null;

alter table public.requests drop constraint if exists requests_status_check;
alter table public.requests add constraint requests_status_check check (status in
  ('ai_pending','not_policy','ambiguous_review','scope_review','voting','threshold_met','exec_review','ready_to_publish','live','declined','closed'));

-- ---------------------------------------------------------------- text history (original is always kept)
create table if not exists public.request_revisions (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests(id) on delete cascade,
  revision integer not null,
  kind text not null check (kind in ('initial','author_resubmit','admin_grammar')),
  title text not null,
  description text,
  proposed_text text,
  edited_by uuid,
  edited_by_name text,
  note text,
  created_at timestamptz not null default now(),
  unique (request_id, revision)
);

-- ---------------------------------------------------------------- model_predictions: one row per triage attempt, snapshot stored at prediction time
create table if not exists public.model_predictions (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests(id) on delete cascade,
  attempt integer not null,
  policy_set_id uuid not null references public.policy_sets(id),
  model_version_id uuid references public.model_versions(id),
  status text not null check (status in ('ok','failed')),
  error text,
  input_hash text,
  truncated boolean,
  m1_class text check (m1_class in ('Policy','Non-policy','Ambiguous')),
  m1_probabilities jsonb,
  m1_routing text check (m1_routing in ('continue_to_model2','stop_with_explanation','route_to_admin_review')),
  route_reason text check (route_reason in ('ambiguous_class','ambiguous_threshold','low_confidence')),
  m2_category text references public.policy_categories(category_id),
  m2_confidence numeric,
  m2_top3 text[],
  m3_no_match boolean,
  m3_provisions jsonb,
  advisory boolean not null default false,
  explanation jsonb,
  result jsonb,
  created_at timestamptz not null default now(),
  unique (request_id, attempt)
);
alter table public.requests drop constraint if exists requests_current_prediction_fk;
alter table public.requests add constraint requests_current_prediction_fk foreign key (current_prediction_id) references public.model_predictions(id);

-- ---------------------------------------------------------------- admin_reviews (policy review and Ambiguous resolution; logged for every review)
create table if not exists public.admin_reviews (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests(id) on delete cascade,
  review_type text not null check (review_type in ('policy_review','ambiguous_review')),
  reviewer_id uuid references public.profiles(id),
  reviewer_name text,
  grammar_edit_made boolean not null default false,
  flag_raised boolean not null default false,
  flag_reason text,
  ambiguous_resolution text check (ambiguous_resolution in ('Policy','Non-policy')),
  ambiguous_reason text,
  reasoning text,
  verified_label_candidate boolean not null default false,
  created_at timestamptz not null default now(),
  check (not flag_raised or coalesce(trim(flag_reason), '') <> ''),
  check (review_type <> 'ambiguous_review' or (ambiguous_resolution is not null and coalesce(trim(reasoning), '') <> ''))
);

-- ---------------------------------------------------------------- notices to the author (e.g. grammar edit made, concern flagged, request stopped)
create table if not exists public.request_notices (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  kind text not null,
  message text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists request_notices_user on public.request_notices(user_id, created_at desc);

-- ---------------------------------------------------------------- rl_interactions: every bandit decision, scoped per policy_set
create or replace function public.ai_reward(p_component text, p_response text) returns numeric language sql immutable as $$
  select case p_component
    when 'suggestion'   then case p_response when 'accepted' then 1 when 'ignored' then 0 when 'replaced' then -0.5 when 'removed' then -1 end
    when 'transparency' then case p_response when 'helpful' then 1 when 'no_rating' then 0 when 'not_helpful' then -1 end
  end $$;

create table if not exists public.rl_interactions (
  id bigserial primary key,
  request_id uuid not null references public.requests(id) on delete cascade,
  prediction_id uuid not null references public.model_predictions(id) on delete cascade,
  policy_set_id uuid not null references public.policy_sets(id),
  model_version_id uuid not null references public.model_versions(id),
  component text not null check (component in ('suggestion','transparency')),
  action_id text not null,
  eligible_arms text[] not null,
  propensity numeric not null check (propensity > 0 and propensity <= 1),
  exploration numeric not null check (exploration >= 0 and exploration <= 0.10),
  context double precision[] not null check (array_length(context, 1) = 12),
  author_response text,
  reward numeric,
  logged_at timestamptz not null default now(),
  responded_at timestamptz,
  unique (request_id, component),
  check (action_id = any(eligible_arms)),
  -- the reward is a pure function of the AUTHOR's response; votes, approvals and Admin or Executive decisions can never set it
  check ((author_response is null and reward is null) or (author_response is not null and reward = public.ai_reward(component, author_response)))
);
create index if not exists rl_interactions_set on public.rl_interactions(policy_set_id, model_version_id, logged_at);

-- ---------------------------------------------------------------- tag provenance (AI-suggested vs user-generated; accepted, edited, rejected)
create table if not exists public.tag_provenance (
  id bigserial primary key,
  request_id uuid not null references public.requests(id) on delete cascade,
  response_id uuid references public.responses(id) on delete cascade,
  tag_id text not null,
  provenance text not null check (provenance in ('ai_suggested','user_generated')),
  outcome text check (outcome in ('accepted','edited','rejected','ignored')),
  created_at timestamptz not null default now()
);
create index if not exists tag_provenance_request on public.tag_provenance(request_id);

-- ---------------------------------------------------------------- verified labels (kept apart from RL rewards) and training cycles
create table if not exists public.verified_labels (
  id uuid primary key default gen_random_uuid(),
  policy_set_id uuid not null default public.default_policy_set() references public.policy_sets(id),
  admin_review_id uuid not null unique references public.admin_reviews(id) on delete cascade,
  request_id uuid not null references public.requests(id) on delete cascade,
  label_kind text not null check (label_kind in ('policy_status','flag')),
  label_value text not null,
  verified_by uuid references public.profiles(id),
  verified_by_name text,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.training_events (
  id uuid primary key default gen_random_uuid(),
  policy_set_id uuid not null default public.default_policy_set() references public.policy_sets(id),
  cycle_cutoff_at timestamptz not null default now(),
  new_feedback_events integer not null,
  new_verified_labels integer not null,
  cumulative_requests integer not null,
  outcome text not null check (outcome in ('insufficient_data','candidate_created','candidate_approved','candidate_rejected','rolled_back')),
  candidate_model_version_id uuid references public.model_versions(id),
  note text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- consent (version and time only; wording and scope come from the approved protocol)
create table if not exists public.consent_records (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  consent_version text not null,
  accepted boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists consent_records_user on public.consent_records(user_id, created_at desc);

-- ---------------------------------------------------------------- row-level security: read only; writes only through RPCs
alter table public.policy_sets enable row level security;
alter table public.policy_categories enable row level security;
alter table public.tag_vocabulary enable row level security;
alter table public.model_versions enable row level security;
alter table public.request_revisions enable row level security;
alter table public.model_predictions enable row level security;
alter table public.admin_reviews enable row level security;
alter table public.request_notices enable row level security;
alter table public.rl_interactions enable row level security;
alter table public.tag_provenance enable row level security;
alter table public.verified_labels enable row level security;
alter table public.training_events enable row level security;
alter table public.consent_records enable row level security;

create or replace function public.can_see_prediction(p uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.requests r where r.id = p and (
    public.my_role() = 'admin' or r.initiator_id = auth.uid()
    or (public.can_see_request(p) and r.status not in ('ai_pending','scope_review','not_policy','ambiguous_review','declined'))))
$$;

drop policy if exists policy_sets_read on public.policy_sets;       create policy policy_sets_read on public.policy_sets for select to authenticated using (true);
drop policy if exists categories_read on public.policy_categories;  create policy categories_read on public.policy_categories for select to authenticated using (true);
drop policy if exists tags_read on public.tag_vocabulary;           create policy tags_read on public.tag_vocabulary for select to authenticated using (true);
drop policy if exists model_versions_admin on public.model_versions; create policy model_versions_admin on public.model_versions for select to authenticated using (public.my_role() = 'admin');
drop policy if exists revisions_read on public.request_revisions;   create policy revisions_read on public.request_revisions for select to authenticated
  using (public.my_role() = 'admin' or exists (select 1 from public.requests r where r.id = request_id and r.initiator_id = auth.uid()));
drop policy if exists predictions_read on public.model_predictions; create policy predictions_read on public.model_predictions for select to authenticated using (public.can_see_prediction(request_id));
drop policy if exists admin_reviews_admin on public.admin_reviews;  create policy admin_reviews_admin on public.admin_reviews for select to authenticated using (public.my_role() = 'admin');  -- voters never see flags
drop policy if exists notices_own on public.request_notices;        create policy notices_own on public.request_notices for select to authenticated using (user_id = auth.uid());
drop policy if exists rl_admin on public.rl_interactions;           create policy rl_admin on public.rl_interactions for select to authenticated using (public.my_role() = 'admin');
drop policy if exists provenance_read on public.tag_provenance;     create policy provenance_read on public.tag_provenance for select to authenticated using (public.can_see_request(request_id));
drop policy if exists verified_admin on public.verified_labels;     create policy verified_admin on public.verified_labels for select to authenticated using (public.my_role() = 'admin');
drop policy if exists training_admin on public.training_events;     create policy training_admin on public.training_events for select to authenticated using (public.my_role() = 'admin');
drop policy if exists consent_own on public.consent_records;        create policy consent_own on public.consent_records for select to authenticated using (user_id = auth.uid());

-- tables are read-only for clients; no insert, update or delete policies exist, and direct DML is revoked as well
revoke insert, update, delete, truncate on
  public.policy_sets, public.policy_categories, public.tag_vocabulary, public.model_versions, public.request_revisions, public.model_predictions,
  public.admin_reviews, public.request_notices, public.rl_interactions, public.tag_provenance, public.verified_labels, public.training_events,
  public.consent_records from anon, authenticated;
revoke all on public.model_versions, public.admin_reviews, public.rl_interactions, public.verified_labels, public.training_events, public.consent_records from anon;
revoke usage, select on all sequences in schema public from anon;
