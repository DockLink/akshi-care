-- Clinic tables for AKSHI CARE.
-- Run this in the Supabase SQL Editor after 001_profiles.sql.
-- The Next.js app still uses localStorage until a later wiring step.
-- Do not copy mock browser patients into these tables.

-- Weekdays match JavaScript Date.getDay(): 0 Sunday through 6 Saturday.

create table if not exists public.hospitals (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null unique,
  usual_surgery_weekday smallint check (
    usual_surgery_weekday is null
    or usual_surgery_weekday between 0 and 6
  ),
  created_at timestamptz not null default now()
);

create table if not exists public.patients (
  id uuid primary key default gen_random_uuid(),
  nic text not null unique,
  name text not null default '',
  phone text not null default '',
  address text not null default '',
  hospital_id uuid references public.hospitals (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint patients_nic_format check (nic ~ '^(?:\d{9}[VX]|\d{12})$')
);

create table if not exists public.encounters (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients (id) on delete cascade,
  doctor_id uuid not null references public.profiles (id),
  eye text check (eye is null or eye in ('RIGHT', 'LEFT')),
  lens_power text,
  notes text not null default '',
  hospital_id uuid references public.hospitals (id),
  created_at timestamptz not null default now()
);

create table if not exists public.follow_ups (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients (id) on delete cascade,
  doctor_id uuid not null references public.profiles (id),
  date date not null,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.consent_forms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label text not null,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  constraint consent_forms_code_format check (code ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
);

create table if not exists public.consent_form_texts (
  id uuid primary key default gen_random_uuid(),
  form_id uuid not null references public.consent_forms (id) on delete cascade,
  language text not null check (language in ('en', 'si', 'ta')),
  body text not null default '',
  created_at timestamptz not null default now(),
  unique (form_id, language)
);

create table if not exists public.consent_submissions (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients (id) on delete cascade,
  form_id uuid not null references public.consent_forms (id),
  language text not null check (language in ('en', 'si', 'ta')),
  patient_name text not null,
  patient_phone text not null,
  address text not null,
  guardian_name text not null,
  guardian_phone text not null,
  guardian_nic text not null,
  hospital_id uuid references public.hospitals (id),
  submitted_at timestamptz not null default now(),
  constraint consent_submissions_guardian_nic_format check (
    guardian_nic ~ '^(?:\d{9}[VX]|\d{12})$'
  )
);

create table if not exists public.approvals (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null unique references public.patients (id) on delete cascade,
  surgery_date date not null,
  surgery_time time not null,
  approved_by uuid not null references public.profiles (id),
  approved_at timestamptz not null default now()
);

create index if not exists encounters_patient_id_idx
  on public.encounters (patient_id, created_at desc);
create index if not exists follow_ups_patient_id_idx
  on public.follow_ups (patient_id, date desc);
create index if not exists consent_submissions_patient_id_idx
  on public.consent_submissions (patient_id, submitted_at desc);
create index if not exists patients_hospital_id_idx
  on public.patients (hospital_id);

insert into public.hospitals (slug, name, usual_surgery_weekday)
values
  ('durdans-hospital', 'Durdans Hospital', 3),
  ('golden-key', 'Golden Key', 1),
  ('nine-wells', 'Nine Wells', 1),
  ('asiri-kandy', 'Asiri Kandy', 6),
  ('venus-hospital-avissawella', 'Venus Hospital Avissawella', null)
on conflict (slug) do update
set
  name = excluded.name,
  usual_surgery_weekday = excluded.usual_surgery_weekday;

insert into public.consent_forms (code, label, is_sample)
values
  ('cataract', 'Cataract surgery consent', false),
  ('sample-a', 'Sample form, not for patient use', true),
  ('sample-b', 'Sample form, not for patient use', true),
  ('glaucoma-surgery-consent', 'Glaucoma surgery consent', false),
  ('retinal-laser-consent', 'Retinal laser consent', false)
on conflict (code) do update
set
  label = excluded.label,
  is_sample = excluded.is_sample;

create or replace function public.current_staff_role()
returns text
language sql
stable
security invoker
set search_path = public
as $$
  select role
  from public.profiles
  where id = (select auth.uid());
$$;

revoke all on function public.current_staff_role() from public, anon;
grant execute on function public.current_staff_role() to authenticated;

alter table public.hospitals enable row level security;
alter table public.patients enable row level security;
alter table public.encounters enable row level security;
alter table public.follow_ups enable row level security;
alter table public.consent_forms enable row level security;
alter table public.consent_form_texts enable row level security;
alter table public.consent_submissions enable row level security;
alter table public.approvals enable row level security;

revoke all on table public.hospitals from anon, authenticated;
revoke all on table public.patients from anon, authenticated;
revoke all on table public.encounters from anon, authenticated;
revoke all on table public.follow_ups from anon, authenticated;
revoke all on table public.consent_forms from anon, authenticated;
revoke all on table public.consent_form_texts from anon, authenticated;
revoke all on table public.consent_submissions from anon, authenticated;
revoke all on table public.approvals from anon, authenticated;

grant select on table public.hospitals to authenticated;
grant select, insert, update on table public.patients to authenticated;
grant select, insert on table public.encounters to authenticated;
grant select, insert on table public.follow_ups to authenticated;
grant select, insert on table public.consent_forms to authenticated;
grant select, insert on table public.consent_form_texts to authenticated;
grant select on table public.consent_submissions to authenticated;
grant select, insert, update on table public.approvals to authenticated;

drop policy if exists "Staff can read hospitals" on public.hospitals;
create policy "Staff can read hospitals"
on public.hospitals
for select
to authenticated
using (public.current_staff_role() in ('doctor', 'admin'));

drop policy if exists "Staff can read patients" on public.patients;
create policy "Staff can read patients"
on public.patients
for select
to authenticated
using (public.current_staff_role() in ('doctor', 'admin'));

drop policy if exists "Doctors can insert patients" on public.patients;
create policy "Doctors can insert patients"
on public.patients
for insert
to authenticated
with check (public.current_staff_role() = 'doctor');

drop policy if exists "Staff can update patients" on public.patients;
create policy "Staff can update patients"
on public.patients
for update
to authenticated
using (public.current_staff_role() in ('doctor', 'admin'))
with check (public.current_staff_role() in ('doctor', 'admin'));

drop policy if exists "Staff can read encounters" on public.encounters;
create policy "Staff can read encounters"
on public.encounters
for select
to authenticated
using (public.current_staff_role() in ('doctor', 'admin'));

drop policy if exists "Doctors can insert encounters" on public.encounters;
create policy "Doctors can insert encounters"
on public.encounters
for insert
to authenticated
with check (
  public.current_staff_role() = 'doctor'
  and doctor_id = (select auth.uid())
);

drop policy if exists "Staff can read follow ups" on public.follow_ups;
create policy "Staff can read follow ups"
on public.follow_ups
for select
to authenticated
using (public.current_staff_role() in ('doctor', 'admin'));

drop policy if exists "Doctors can insert follow ups" on public.follow_ups;
create policy "Doctors can insert follow ups"
on public.follow_ups
for insert
to authenticated
with check (
  public.current_staff_role() = 'doctor'
  and doctor_id = (select auth.uid())
);

drop policy if exists "Staff can read consent forms" on public.consent_forms;
create policy "Staff can read consent forms"
on public.consent_forms
for select
to authenticated
using (public.current_staff_role() in ('doctor', 'admin'));

drop policy if exists "Doctors can insert consent forms" on public.consent_forms;
create policy "Doctors can insert consent forms"
on public.consent_forms
for insert
to authenticated
with check (public.current_staff_role() = 'doctor');

drop policy if exists "Staff can read consent form texts" on public.consent_form_texts;
create policy "Staff can read consent form texts"
on public.consent_form_texts
for select
to authenticated
using (public.current_staff_role() in ('doctor', 'admin'));

drop policy if exists "Doctors can insert consent form texts" on public.consent_form_texts;
create policy "Doctors can insert consent form texts"
on public.consent_form_texts
for insert
to authenticated
with check (public.current_staff_role() = 'doctor');

drop policy if exists "Staff can read consent submissions" on public.consent_submissions;
create policy "Staff can read consent submissions"
on public.consent_submissions
for select
to authenticated
using (public.current_staff_role() in ('doctor', 'admin'));

drop policy if exists "Staff can read approvals" on public.approvals;
create policy "Staff can read approvals"
on public.approvals
for select
to authenticated
using (public.current_staff_role() in ('doctor', 'admin'));

drop policy if exists "Admins can insert approvals" on public.approvals;
create policy "Admins can insert approvals"
on public.approvals
for insert
to authenticated
with check (
  public.current_staff_role() = 'admin'
  and approved_by = (select auth.uid())
);

drop policy if exists "Admins can update approvals" on public.approvals;
create policy "Admins can update approvals"
on public.approvals
for update
to authenticated
using (public.current_staff_role() = 'admin')
with check (public.current_staff_role() = 'admin');

-- Status, once the UI is wired:
-- no consent submission = Consent pending
-- consent received and no approval = Awaiting approval
-- approval row exists = Approved

-- After running this file, check:
-- select name, usual_surgery_weekday from public.hospitals order by name;
-- select code, is_sample from public.consent_forms order by code;
-- select relname, relrowsecurity
-- from pg_class
-- where relnamespace = 'public'::regnamespace
--   and relname in (
--     'hospitals', 'patients', 'encounters', 'follow_ups',
--     'consent_forms', 'consent_form_texts', 'consent_submissions', 'approvals'
--   );
