-- EquiAI – role requests visible to Admin (run once in SQL Editor)
-- Safe to re-run.

-- 1) Columns
alter table public.profiles add column if not exists requested_role text;
alter table public.profiles add column if not exists must_change_password boolean not null default false;
alter table public.profiles add column if not exists verified_at timestamptz;
alter table public.profiles add column if not exists verified_by_name text;

alter table public.profiles drop constraint if exists profiles_requested_role_check;
alter table public.profiles add constraint profiles_requested_role_check
  check (requested_role is null or requested_role in ('student','faculty','executive','admin'));

-- 2) Signup trigger: ALWAYS copy requested_role from auth metadata
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare req text;
begin
  req := lower(trim(coalesce(new.raw_user_meta_data->>'requested_role', 'student')));
  if req not in ('student','faculty','executive','admin') then
    req := 'student';
  end if;

  insert into public.profiles (id, email, full_name, role, requested_role, must_change_password)
  values (
    new.id,
    new.email,
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(coalesce(new.email, 'user'), '@', 1)),
    'student',
    req,
    false
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(nullif(excluded.full_name, ''), public.profiles.full_name),
    requested_role = coalesce(excluded.requested_role, public.profiles.requested_role);

  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3) Backfill requested_role from existing auth users' metadata
update public.profiles p
set
  requested_role = coalesce(
    p.requested_role,
    nullif(lower(trim(u.raw_user_meta_data->>'requested_role')), ''),
    'student'
  ),
  email = coalesce(p.email, u.email),
  full_name = coalesce(
    nullif(p.full_name, ''),
    nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
    split_part(coalesce(u.email, 'user'), '@', 1)
  )
from auth.users u
where u.id = p.id;

-- Insert any auth users missing from profiles
insert into public.profiles (id, email, full_name, role, requested_role)
select
  u.id,
  u.email,
  coalesce(nullif(trim(u.raw_user_meta_data->>'full_name'), ''), split_part(coalesce(u.email, 'user'), '@', 1)),
  'student',
  case
    when lower(trim(coalesce(u.raw_user_meta_data->>'requested_role', 'student'))) in ('student','faculty','executive','admin')
      then lower(trim(coalesce(u.raw_user_meta_data->>'requested_role', 'student')))
    else 'student'
  end
from auth.users u
on conflict (id) do nothing;

-- 4) RLS: admin can read everyone; user can read self; user can update own request fields
alter table public.profiles enable row level security;

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.my_role() = 'admin');

drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- 5) Admin role assignment
create or replace function public.admin_set_role(target_email text, new_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() <> 'admin' then
    raise exception 'Only Admins can assign roles';
  end if;
  if new_role not in ('student','faculty','executive','admin') then
    raise exception 'Unknown role';
  end if;
  update public.profiles
  set
    role = new_role,
    verified_at = now(),
    verified_by_name = public.my_name(),
    must_change_password = case
      when new_role in ('faculty','executive','admin') then true
      else must_change_password
    end
  where lower(email) = lower(target_email);
  if not found then
    raise exception 'No user with that email';
  end if;
end $$;

create or replace function public.clear_must_change_password() returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set must_change_password = false where id = auth.uid();
end $$;

grant execute on function public.admin_set_role(text, text) to authenticated;
grant execute on function public.clear_must_change_password() to authenticated;

-- 6) Helper: list pending role requests (admin only)
create or replace function public.admin_pending_role_requests()
returns table (
  id uuid,
  email text,
  full_name text,
  role text,
  requested_role text,
  created_at timestamptz
)
language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() <> 'admin' then
    raise exception 'Only Admins can view role requests';
  end if;
  return query
    select p.id, p.email, p.full_name, p.role, p.requested_role, p.created_at
    from public.profiles p
    where p.requested_role is not null
      and p.requested_role <> 'student'
      and p.role is distinct from p.requested_role
    order by p.created_at desc nulls last;
end $$;

grant execute on function public.admin_pending_role_requests() to authenticated;
