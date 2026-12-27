-- EquiAI: fix "permission denied" when saving avatar_url on profiles
-- Run this whole script in Supabase → SQL Editor (as postgres / project owner)

alter table public.profiles
  add column if not exists avatar_url text;

-- Table privilege (RLS alone is not enough)
grant select, update on public.profiles to authenticated;

-- RLS must be on
alter table public.profiles enable row level security;

-- Allow each user to update ONLY their own row
drop policy if exists "Profiles self update" on public.profiles;
drop policy if exists profiles_self_update on public.profiles;
drop policy if exists profiles_update_own on public.profiles;

create policy profiles_update_own
  on public.profiles
  for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- Reliable path: security-definer function (bypasses RLS safely for own row only)
create or replace function public.set_my_avatar(p_url text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not authenticated';
  end if;
  update public.profiles
     set avatar_url = nullif(trim(p_url), '')
   where id = uid;
  if not found then
    raise exception 'Profile row not found for current user';
  end if;
  return (select avatar_url from public.profiles where id = uid);
end;
$$;

revoke all on function public.set_my_avatar(text) from public;
grant execute on function public.set_my_avatar(text) to authenticated;

-- Optional: also allow clearing avatar
create or replace function public.clear_my_avatar()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  update public.profiles set avatar_url = null where id = auth.uid();
end;
$$;

revoke all on function public.clear_my_avatar() from public;
grant execute on function public.clear_my_avatar() to authenticated;

-- Storage bucket (keep public for display in app)
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do update set public = excluded.public;

drop policy if exists "Avatar public read" on storage.objects;
drop policy if exists "Avatar owner upload" on storage.objects;
drop policy if exists "Avatar owner update" on storage.objects;
drop policy if exists "Avatar owner delete" on storage.objects;

create policy "Avatar public read"
  on storage.objects for select
  using (bucket_id = 'avatars');

create policy "Avatar owner upload"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and name like auth.uid()::text || '/%');

create policy "Avatar owner update"
  on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and name like auth.uid()::text || '/%')
  with check (bucket_id = 'avatars' and name like auth.uid()::text || '/%');

create policy "Avatar owner delete"
  on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and name like auth.uid()::text || '/%');
