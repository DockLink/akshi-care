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
