-- Store the name and phone the patient typed on the consent form.
-- Keep the existing patient-row rule: do not replace a doctor-entered name or phone.
-- Run this in the Supabase SQL Editor after 004_nic_consent_api.sql.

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

revoke all on function public.submit_consent(text, text, text, text, text, text, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.submit_consent(text, text, text, text, text, text, text, text, text, boolean) to service_role;
