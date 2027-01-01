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
  v_locked_name text;
  v_locked_phone text;
  v_has_encounter boolean := false;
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

  select exists (
    select 1 from public.encounters e where e.patient_id = v_patient.id
  ) into v_has_encounter;

  v_locked_name := case
    when v_has_encounter then coalesce(public.blank_to_null(v_patient.name), v_name)
    else v_name
  end;
  v_locked_phone := case
    when v_has_encounter then coalesce(public.blank_to_null(v_patient.phone), v_phone)
    else v_phone
  end;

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
    v_locked_name,
    v_locked_phone,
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
