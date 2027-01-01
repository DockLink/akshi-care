-- AKSHI CARE full target schema.
-- Apply in order on a new database, or run 001 through 005 on an existing one.
-- This file is the complete current schema: profiles, clinic tables, doctor edit policies,
-- NIC-linked consent, SMS log, and atomic write functions.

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



-- Allow doctors to edit clinical notes and follow-ups from the doctor portal.
-- Run this in the Supabase SQL Editor after 002_clinic_schema.sql.

grant update on table public.encounters to authenticated;
grant update on table public.follow_ups to authenticated;

drop policy if exists "Doctors can update encounters" on public.encounters;
create policy "Doctors can update encounters"
on public.encounters
for update
to authenticated
using (public.current_staff_role() = 'doctor')
with check (public.current_staff_role() = 'doctor');

drop policy if exists "Doctors can update follow ups" on public.follow_ups;
create policy "Doctors can update follow ups"
on public.follow_ups
for update
to authenticated
using (public.current_staff_role() = 'doctor')
with check (public.current_staff_role() = 'doctor');



-- NIC-linked doctor entry, public consent, SMS log, and atomic write functions.
-- Run this in the Supabase SQL Editor after 003_doctor_edit_policies.sql.

alter table public.patients
  add column if not exists eye text check (eye is null or eye in ('RIGHT', 'LEFT'));

alter table public.patients
  add column if not exists surgery_date date;

alter table public.patients
  add column if not exists surgery_time time;

alter table public.consent_submissions
  drop constraint if exists consent_submissions_patient_form_key;

alter table public.consent_submissions
  add constraint consent_submissions_patient_form_key unique (patient_id, form_id);

create table if not exists public.sms_log (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients (id) on delete cascade,
  kind text not null check (
    kind in ('consent_received', 'pre_surgery', 'post_operative')
  ),
  phone text not null,
  status text not null check (status in ('sent', 'failed')),
  provider text not null,
  created_at timestamptz not null default now()
);

create index if not exists sms_log_patient_id_idx
  on public.sms_log (patient_id, created_at desc);

create index if not exists sms_log_kind_status_idx
  on public.sms_log (kind, status, created_at desc);

alter table public.sms_log enable row level security;

revoke all on table public.sms_log from anon, authenticated;
grant select on table public.sms_log to authenticated;

drop policy if exists "Staff can read sms log" on public.sms_log;
create policy "Staff can read sms log"
on public.sms_log
for select
to authenticated
using (public.current_staff_role() in ('doctor', 'admin'));

grant insert on table public.consent_submissions to service_role;
grant select, insert, update on table public.sms_log to service_role;
grant select, insert, update on table public.patients to service_role;
grant select, insert on table public.encounters to service_role;
grant select on table public.hospitals to service_role;
grant select, insert, update on table public.consent_forms to service_role;
grant select on table public.consent_form_texts to service_role;
grant select, insert, update on table public.approvals to service_role;

create or replace function public.normalize_nic(p_nic text)
returns text
language sql
immutable
as $$
  select regexp_replace(upper(btrim(coalesce(p_nic, ''))), '([0-9]{9})([VX])$', '\1\2');
$$;

create or replace function public.is_valid_nic(p_nic text)
returns boolean
language sql
immutable
as $$
  select public.normalize_nic(p_nic) ~ '^(?:\d{9}[VX]|\d{12})$';
$$;

create or replace function public.blank_to_null(p_value text)
returns text
language sql
immutable
as $$
  select nullif(btrim(coalesce(p_value, '')), '');
$$;

create or replace function public.hospital_id_for_name(p_name text)
returns uuid
language plpgsql
stable
set search_path = public
as $$
declare
  v_id uuid;
  v_name text := public.blank_to_null(p_name);
begin
  if v_name is null then
    return null;
  end if;

  select id into v_id
  from public.hospitals
  where name = v_name;

  if v_id is null then
    raise exception 'The selected hospital is not configured.';
  end if;

  return v_id;
end;
$$;

create or replace function public.save_doctor_encounter(
  p_nic text,
  p_name text,
  p_phone text,
  p_eye text,
  p_hospital_name text,
  p_lens_power text,
  p_notes text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nic text := public.normalize_nic(p_nic);
  v_name text := public.blank_to_null(p_name);
  v_phone text := public.blank_to_null(p_phone);
  v_eye text := public.blank_to_null(p_eye);
  v_lens text := public.blank_to_null(p_lens_power);
  v_notes text := coalesce(btrim(p_notes), '');
  v_hospital_id uuid;
  v_patient_id uuid;
  v_doctor_id uuid := auth.uid();
begin
  if public.current_staff_role() is distinct from 'doctor' then
    raise exception 'Doctor access required.';
  end if;

  if v_doctor_id is null then
    raise exception 'Doctor access required.';
  end if;

  if not public.is_valid_nic(v_nic) then
    raise exception 'Enter a valid NIC number.';
  end if;

  if v_name is null then
    raise exception 'Enter the patient''s full name.';
  end if;

  if v_eye is not null and v_eye not in ('RIGHT', 'LEFT') then
    raise exception 'Eye must be RIGHT or LEFT.';
  end if;

  v_hospital_id := public.hospital_id_for_name(p_hospital_name);

  insert into public.patients (nic, name, phone, eye, hospital_id)
  values (
    v_nic,
    v_name,
    coalesce(v_phone, ''),
    v_eye,
    v_hospital_id
  )
  on conflict (nic) do update
  set
    name = coalesce(v_name, public.patients.name),
    phone = coalesce(v_phone, public.patients.phone),
    eye = coalesce(v_eye, public.patients.eye),
    hospital_id = coalesce(v_hospital_id, public.patients.hospital_id),
    updated_at = now()
  returning id into v_patient_id;

  insert into public.encounters (
    patient_id,
    doctor_id,
    eye,
    lens_power,
    notes,
    hospital_id
  )
  values (
    v_patient_id,
    v_doctor_id,
    coalesce(v_eye, (select eye from public.patients where id = v_patient_id)),
    v_lens,
    v_notes,
    coalesce(v_hospital_id, (select hospital_id from public.patients where id = v_patient_id))
  );

  return v_patient_id;
end;
$$;

create or replace function public.lookup_consent_hospital(p_nic text)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_nic text := public.normalize_nic(p_nic);
  v_hospital text;
begin
  if not public.is_valid_nic(v_nic) then
    return null;
  end if;

  select h.name into v_hospital
  from public.patients p
  left join public.hospitals h on h.id = p.hospital_id
  where p.nic = v_nic
    and exists (
      select 1 from public.encounters e where e.patient_id = p.id
    );

  return v_hospital;
end;
$$;

create or replace function public.lookup_consent_prefill(p_nic text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_nic text := public.normalize_nic(p_nic);
  v_name text;
  v_phone text;
  v_hospital text;
  v_has_encounter boolean := false;
begin
  if not public.is_valid_nic(v_nic) then
    return jsonb_build_object('name', null, 'phone', null, 'hospital', null);
  end if;

  select
    public.blank_to_null(p.name),
    public.blank_to_null(p.phone),
    h.name,
    exists (select 1 from public.encounters e where e.patient_id = p.id)
  into v_name, v_phone, v_hospital, v_has_encounter
  from public.patients p
  left join public.hospitals h on h.id = p.hospital_id
  where p.nic = v_nic;

  if not found or not v_has_encounter then
    return jsonb_build_object('name', null, 'phone', null, 'hospital', null);
  end if;

  return jsonb_build_object(
    'name', v_name,
    'phone', v_phone,
    'hospital', v_hospital
  );
end;
$$;

create or replace function public.submit_consent(
  p_nic text,
  p_form_code text,
  p_language text,
  p_patient_name text,
  p_patient_phone text,
  p_address text,
  p_guardian_name text,
  p_guardian_phone text,
  p_guardian_nic text,
  p_agreed boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nic text := public.normalize_nic(p_nic);
  v_guardian_nic text := public.normalize_nic(p_guardian_nic);
  v_form public.consent_forms%rowtype;
  v_patient public.patients%rowtype;
  v_existing public.consent_submissions%rowtype;
  v_name text := public.blank_to_null(p_patient_name);
  v_phone text := public.blank_to_null(p_patient_phone);
  v_address text := public.blank_to_null(p_address);
  v_guardian_name text := public.blank_to_null(p_guardian_name);
  v_guardian_phone text := public.blank_to_null(p_guardian_phone);
  v_submission_id uuid;
  v_created boolean := false;
  v_hospital_name text;
begin
  if p_agreed is not true then
    raise exception 'Confirm the consent agreement before submitting.';
  end if;

  if not public.is_valid_nic(v_nic) then
    raise exception 'Enter a valid NIC number.';
  end if;

  if v_name is null then
    raise exception 'Enter the patient name.';
  end if;

  if v_phone is null or v_phone !~ '^\d{10}$' then
    raise exception 'Enter a 10-digit contact number.';
  end if;

  if v_address is null then
    raise exception 'Enter the home address.';
  end if;

  if v_guardian_name is null then
    raise exception 'Enter the guardian name.';
  end if;

  if v_guardian_phone is null or v_guardian_phone !~ '^\d{10}$' then
    raise exception 'Enter a 10-digit guardian contact number.';
  end if;

  if not public.is_valid_nic(v_guardian_nic) then
    raise exception 'Enter a valid guardian NIC number.';
  end if;

  if p_language not in ('en', 'si', 'ta') then
    raise exception 'Unsupported consent language.';
  end if;

  select * into v_form
  from public.consent_forms
  where code = p_form_code;

  if not found or v_form.is_sample then
    raise exception 'This consent form cannot be submitted.';
  end if;

  insert into public.patients (nic, name, phone, address)
  values (v_nic, v_name, v_phone, v_address)
  on conflict (nic) do update
  set
    name = case
      when public.blank_to_null(public.patients.name) is null then excluded.name
      else public.patients.name
    end,
    phone = case
      when public.blank_to_null(public.patients.phone) is null then excluded.phone
      else public.patients.phone
    end,
    address = case
      when public.blank_to_null(public.patients.address) is null then excluded.address
      else public.patients.address
    end,
    updated_at = now()
  returning * into v_patient;

  select * into v_existing
  from public.consent_submissions
  where patient_id = v_patient.id
    and form_id = v_form.id;

  if found then
    if exists (select 1 from public.approvals a where a.patient_id = v_patient.id) then
      raise exception 'This consent form has already been submitted.';
    end if;

    select h.name into v_hospital_name
    from public.hospitals h
    where h.id = v_existing.hospital_id;

    return jsonb_build_object(
      'submission_id', v_existing.id,
      'patient_id', v_patient.id,
      'created', false,
      'hospital', v_hospital_name
    );
  end if;

  insert into public.consent_submissions (
    patient_id,
    form_id,
    language,
    patient_name,
    patient_phone,
    address,
    guardian_name,
    guardian_phone,
    guardian_nic,
    hospital_id
  )
  values (
    v_patient.id,
    v_form.id,
    p_language,
    v_name,
    v_phone,
    v_address,
    v_guardian_name,
    v_guardian_phone,
    v_guardian_nic,
    v_patient.hospital_id
  )
  returning id into v_submission_id;

  v_created := true;

  select h.name into v_hospital_name
  from public.hospitals h
  where h.id = v_patient.hospital_id;

  return jsonb_build_object(
    'submission_id', v_submission_id,
    'patient_id', v_patient.id,
    'created', v_created,
    'hospital', v_hospital_name
  );
exception
  when unique_violation then
    select s.id, s.patient_id, h.name
    into v_submission_id, v_patient.id, v_hospital_name
    from public.consent_submissions s
    join public.patients p on p.id = s.patient_id
    join public.consent_forms f on f.id = s.form_id
    left join public.hospitals h on h.id = s.hospital_id
    where p.nic = v_nic
      and f.code = p_form_code;

    if v_submission_id is null then
      raise;
    end if;

    return jsonb_build_object(
      'submission_id', v_submission_id,
      'patient_id', v_patient.id,
      'created', false,
      'hospital', v_hospital_name
    );
end;
$$;

revoke all on function public.normalize_nic(text) from public, anon, authenticated;
revoke all on function public.is_valid_nic(text) from public, anon, authenticated;
revoke all on function public.blank_to_null(text) from public, anon, authenticated;
revoke all on function public.hospital_id_for_name(text) from public, anon, authenticated;
revoke all on function public.save_doctor_encounter(text, text, text, text, text, text, text) from public, anon;
revoke all on function public.lookup_consent_hospital(text) from public, anon, authenticated;
revoke all on function public.lookup_consent_prefill(text) from public, anon, authenticated;
revoke all on function public.submit_consent(text, text, text, text, text, text, text, text, text, boolean) from public, anon, authenticated;

grant execute on function public.save_doctor_encounter(text, text, text, text, text, text, text) to authenticated;
grant execute on function public.lookup_consent_hospital(text) to service_role;
grant execute on function public.lookup_consent_prefill(text) to service_role;
grant execute on function public.submit_consent(text, text, text, text, text, text, text, text, text, boolean) to service_role;
grant execute on function public.normalize_nic(text) to service_role, authenticated;
grant execute on function public.is_valid_nic(text) to service_role, authenticated;

-- Status, once lists read the same patient row:
-- no consent submission = Consent pending
-- consent received and no approval = Awaiting approval
-- approval row exists = Approved

