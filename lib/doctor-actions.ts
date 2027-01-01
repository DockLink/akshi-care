"use server";

import { revalidatePath } from "next/cache";
import { requireStaffRole } from "@/lib/auth";
import { loadDoctorPatient } from "@/lib/doctor-patients";
import { isValidPatientNic, normalizeNic } from "@/lib/patient-data";
import { PatientHospitalConflictError } from "@/lib/patient-hospital-conflict";
import type { Eye, FollowUp, PatientNote, PatientRecord } from "@/lib/patient-types";
import { createClient } from "@/lib/supabase/server";

export type NewDoctorPatientInput = {
  nic: string;
  name: string;
  phone: string;
  eye: Eye | null;
  lensPower: string | null;
  hospital: string | null;
  clinicalNote: string;
};

export type DoctorPatientEditInput = {
  name: string;
  phone: string;
  address: string;
  eye: Eye | null;
  lensPower: string | null;
  hospital: string | null;
  notes: PatientNote[];
  followUps: FollowUp[];
};

export type DoctorActionResult =
  | { ok: true; patient: PatientRecord }
  | { ok: false; error: string };

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

function noteTimestamp(date: string) {
  return `${date}T12:00:00.000Z`;
}

async function hospitalIdForName(
  supabase: Awaited<ReturnType<typeof createClient>>,
  hospital: string | null,
) {
  const name = hospital?.trim() || null;
  if (!name) return null;

  const { data, error } = await supabase
    .from("hospitals")
    .select("id")
    .eq("name", name)
    .maybeSingle();

  if (error || !data) {
    throw new Error("The selected hospital is not configured.");
  }

  return data.id as string;
}

async function hospitalNameForId(
  supabase: Awaited<ReturnType<typeof createClient>>,
  hospitalId: string | null,
) {
  if (!hospitalId) return null;
  const { data } = await supabase
    .from("hospitals")
    .select("name")
    .eq("id", hospitalId)
    .maybeSingle();
  return (data?.name as string | undefined) ?? null;
}

function revalidateDoctorPatient(patientId: string) {
  revalidatePath("/doctor");
  revalidatePath("/doctor/patients");
  revalidatePath(`/doctor/patients/${patientId}`);
  revalidatePath(`/doctor/patients/${patientId}/edit`);
}

export async function saveDoctorPatient(
  input: NewDoctorPatientInput,
): Promise<DoctorActionResult> {
  const session = await requireStaffRole("doctor");
  const supabase = await createClient();
  const nic = normalizeNic(input.nic);

  if (!isValidPatientNic(nic)) {
    return { ok: false, error: "Enter a valid NIC number." };
  }
  if (!input.name.trim()) {
    return { ok: false, error: "Enter the patient's full name." };
  }

  try {
    const requestedHospital = input.hospital?.trim() || null;
    const requestedHospitalId = await hospitalIdForName(supabase, requestedHospital);
    const { data: existing, error: existingError } = await supabase
      .from("patients")
      .select("id, name, phone, hospital_id")
      .eq("nic", nic)
      .maybeSingle();

    if (existingError) {
      return { ok: false, error: "Could not save the patient record." };
    }

    let patientId: string;

    if (existing) {
      const existingHospital = await hospitalNameForId(supabase, existing.hospital_id);
      if (
        existingHospital &&
        requestedHospital &&
        existingHospital !== requestedHospital
      ) {
        return {
          ok: false,
          error: new PatientHospitalConflictError(nic, existingHospital, requestedHospital).message,
        };
      }

      const { error: updateError } = await supabase
        .from("patients")
        .update({
          name: input.name.trim() || existing.name,
          phone: input.phone.trim() || existing.phone,
          hospital_id: requestedHospitalId ?? existing.hospital_id,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id);

      if (updateError) {
        return { ok: false, error: "Could not save the patient record." };
      }
      patientId = existing.id;
    } else {
      const { data: created, error: insertError } = await supabase
        .from("patients")
        .insert({
          nic,
          name: input.name.trim(),
          phone: input.phone.trim(),
          hospital_id: requestedHospitalId,
        })
        .select("id")
        .single();

      if (insertError || !created) {
        return { ok: false, error: "Could not save the patient record." };
      }
      patientId = created.id;
    }

    const clinicalNote = input.clinicalNote.trim();
    if (clinicalNote || input.eye || input.lensPower?.trim()) {
      const { error: encounterError } = await supabase.from("encounters").insert({
        patient_id: patientId,
        doctor_id: session.userId,
        eye: input.eye,
        lens_power: input.lensPower?.trim() || null,
        notes: clinicalNote,
        hospital_id: requestedHospitalId,
      });

      if (encounterError) {
        return { ok: false, error: "Could not save the clinical note." };
      }
    }

    const patient = await loadDoctorPatient(patientId);
    if (!patient) {
      return { ok: false, error: "The patient record was saved but could not be reloaded." };
    }

    revalidateDoctorPatient(patientId);
    return { ok: true, patient };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Could not save the patient record.",
    };
  }
}

export async function updateDoctorPatient(
  patientId: string,
  input: DoctorPatientEditInput,
): Promise<DoctorActionResult> {
  const session = await requireStaffRole("doctor");
  const supabase = await createClient();

  if (!input.name.trim()) {
    return { ok: false, error: "Enter the patient's full name." };
  }

  try {
    const hospitalId = await hospitalIdForName(supabase, input.hospital);
    const { error: updateError } = await supabase
      .from("patients")
      .update({
        name: input.name.trim(),
        phone: input.phone.trim(),
        address: input.address.trim(),
        hospital_id: hospitalId,
        updated_at: new Date().toISOString(),
      })
      .eq("id", patientId);

    if (updateError) {
      return { ok: false, error: "Could not save the patient record." };
    }

    for (const note of input.notes) {
      const detail = note.detail.trim();
      if (!note.date || !detail) {
        return { ok: false, error: "Each clinical note needs a date and details." };
      }

      if (isUuid(note.id)) {
        const { error } = await supabase
          .from("encounters")
          .update({
            notes: detail,
            created_at: noteTimestamp(note.date),
          })
          .eq("id", note.id)
          .eq("patient_id", patientId);
        if (error) {
          return { ok: false, error: "Could not save the clinical notes." };
        }
      } else {
        const { error } = await supabase.from("encounters").insert({
          patient_id: patientId,
          doctor_id: session.userId,
          notes: detail,
          created_at: noteTimestamp(note.date),
        });
        if (error) {
          return { ok: false, error: "Could not save the clinical notes." };
        }
      }
    }

    const { data: latestEncounter } = await supabase
      .from("encounters")
      .select("id")
      .eq("patient_id", patientId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (latestEncounter) {
      const { error } = await supabase
        .from("encounters")
        .update({
          eye: input.eye,
          lens_power: input.lensPower?.trim() || null,
          hospital_id: hospitalId,
        })
        .eq("id", latestEncounter.id);
      if (error) {
        return { ok: false, error: "Could not save the clinical details." };
      }
    } else if (input.eye || input.lensPower?.trim() || hospitalId) {
      const { error } = await supabase.from("encounters").insert({
        patient_id: patientId,
        doctor_id: session.userId,
        eye: input.eye,
        lens_power: input.lensPower?.trim() || null,
        hospital_id: hospitalId,
        notes: "",
      });
      if (error) {
        return { ok: false, error: "Could not save the clinical details." };
      }
    }

    for (const followUp of input.followUps) {
      if (!followUp.date) {
        return { ok: false, error: "Each follow-up needs a date." };
      }

      if (isUuid(followUp.id)) {
        const { error } = await supabase
          .from("follow_ups")
          .update({
            date: followUp.date,
            notes: followUp.notes.trim(),
          })
          .eq("id", followUp.id)
          .eq("patient_id", patientId);
        if (error) {
          return { ok: false, error: "Could not save the follow-ups." };
        }
      } else {
        const { error } = await supabase.from("follow_ups").insert({
          patient_id: patientId,
          doctor_id: session.userId,
          date: followUp.date,
          notes: followUp.notes.trim(),
        });
        if (error) {
          return { ok: false, error: "Could not save the follow-ups." };
        }
      }
    }

    const patient = await loadDoctorPatient(patientId);
    if (!patient) {
      return { ok: false, error: "The patient record was saved but could not be reloaded." };
    }

    revalidateDoctorPatient(patientId);
    return { ok: true, patient };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Could not save the patient record.",
    };
  }
}

export async function addDoctorFollowUp(
  patientId: string,
  date: string,
  notes: string,
): Promise<DoctorActionResult> {
  const session = await requireStaffRole("doctor");
  const supabase = await createClient();

  if (!date) {
    return { ok: false, error: "Choose a date for the follow-up." };
  }

  const { error } = await supabase.from("follow_ups").insert({
    patient_id: patientId,
    doctor_id: session.userId,
    date,
    notes: notes.trim(),
  });

  if (error) {
    return { ok: false, error: "Could not save the follow-up." };
  }

  const patient = await loadDoctorPatient(patientId);
  if (!patient) {
    return { ok: false, error: "The follow-up was saved but the record could not be reloaded." };
  }

  revalidateDoctorPatient(patientId);
  return { ok: true, patient };
}
