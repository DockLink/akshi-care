-- Staff profiles for doctor and admin portals.
-- Run this in the Supabase SQL Editor, then insert one row per staff user.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  role text not null check (role in ('doctor', 'admin')),
  full_name text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;

drop policy if exists "Staff can read own profile" on public.profiles;
create policy "Staff can read own profile"
on public.profiles
for select
to authenticated
using (id = (select auth.uid()));

-- After creating Auth users, insert matching rows, for example:
-- insert into public.profiles (id, email, role, full_name)
-- values
--   ('DOCTOR_USER_UUID', 'doctor@example.com', 'doctor', 'Doctor'),
--   ('ADMIN_USER_UUID', 'admin@example.com', 'admin', 'Admin');
