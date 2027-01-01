"use server";

import { revalidatePath } from "next/cache";
import { requireStaffRole } from "@/lib/auth";
import { loadClinicPatient } from "@/lib/clinic-patients";
import { sendPatientSms } from "@/lib/sms";
import { createClient } from "@/lib/supabase/server";
import type { PatientRecord } from "@/lib/patient-types";

function revalidateAdmin(patientId: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/patients");
  revalidatePath("/admin/approvals");
  revalidatePath(`/admin/patients/${patientId}`);
}

export async function saveAdminSchedule(
  patientId: string,
  surgeryDate: string,
  surgeryTime: string,
) {
  await requireStaffRole("admin");
  const supabase = await createClient();
  const { error } = await supabase
    .from("patients")
    .update({
      surgery_date: surgeryDate || null,
      surgery_time: surgeryTime || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", patientId);

  if (error) {
    throw new Error("Could not save the surgery schedule.");
  }

  const patient = await loadClinicPatient(patientId);
  if (!patient) throw new Error("The schedule was saved but the record could not be reloaded.");
  revalidateAdmin(patientId);
  return patient;
}

export async function approveAdminPatient(patientId: string): Promise<PatientRecord> {
  const session = await requireStaffRole("admin");
  const supabase = await createClient();
  const current = await loadClinicPatient(patientId);

  if (!current) throw new Error("Patient not found.");
  if (current.status !== "Awaiting approval") {
    throw new Error("This patient is not awaiting approval.");
  }
  if (!current.eye) throw new Error("Record the patient's eye before approving.");
  if (!current.surgeryDate || !current.surgeryTime) {
    throw new Error("Complete the surgery schedule before approving.");
  }

  const { error } = await supabase.from("approvals").upsert(
    {
      patient_id: patientId,
      surgery_date: current.surgeryDate,
      surgery_time: current.surgeryTime,
      approved_by: session.userId,
    },
    { onConflict: "patient_id" },
  );

  if (error) {
    throw new Error("Could not save the surgery approval.");
  }

  const { data: phoneRow } = await supabase
    .from("patients")
    .select("phone, consent_submissions ( patient_phone, submitted_at )")
    .eq("id", patientId)
    .maybeSingle();

  const submissions = (phoneRow?.consent_submissions ?? []) as {
    patient_phone: string;
    submitted_at: string;
  }[];
  const latestConsent = [...submissions].sort((a, b) =>
    b.submitted_at.localeCompare(a.submitted_at),
  )[0];

  await sendPatientSms({
    patientId,
    doctorPhone: phoneRow?.phone ?? "",
    consentPhone: latestConsent?.patient_phone ?? "",
    kind: "pre_surgery",
  });

  const patient = await loadClinicPatient(patientId);
  if (!patient) throw new Error("The approval was saved but the record could not be reloaded.");
  revalidateAdmin(patientId);
  return patient;
}

export async function updateAdminPatient(
  patientId: string,
  changes: Partial<Pick<PatientRecord, "name" | "phone" | "address" | "hospital" | "eye">>,
) {
  await requireStaffRole("admin");
  const supabase = await createClient();
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };

  if (typeof changes.name === "string") patch.name = changes.name.trim();
  if (typeof changes.phone === "string") patch.phone = changes.phone.trim();
  if (typeof changes.address === "string") patch.address = changes.address.trim();
  if (changes.eye === "RIGHT" || changes.eye === "LEFT" || changes.eye === null) {
    patch.eye = changes.eye;
  }

  if (changes.hospital !== undefined) {
    if (!changes.hospital) {
      patch.hospital_id = null;
    } else {
      const { data } = await supabase
        .from("hospitals")
        .select("id")
        .eq("name", changes.hospital)
        .maybeSingle();
      if (!data) throw new Error("The selected hospital is not configured.");
      patch.hospital_id = data.id;
    }
  }

  const { error } = await supabase.from("patients").update(patch).eq("id", patientId);
  if (error) throw new Error("Could not save the patient record.");

  const patient = await loadClinicPatient(patientId);
  if (!patient) throw new Error("The patient record was saved but could not be reloaded.");
  revalidateAdmin(patientId);
  return patient;
}
