import { requireStaffApiRole } from "@/lib/auth";
import { isValidPatientNic, normalizeNic } from "@/lib/nic";
import { loadClinicPatient } from "@/lib/clinic-patients";
import { createClient } from "@/lib/supabase/server";
import type { Eye, PatientRecord } from "@/lib/patient-types";

export type EncounterInput = {
  nic: string;
  name: string;
  phone: string;
  eye: Eye | null;
  hospital: string | null;
  lensPower: string | null;
  notes: string;
};

export type EncounterSaveResult =
  | { ok: true; patient: PatientRecord }
  | { ok: false; error: string; status: number };

function asEye(value: unknown): Eye | null | undefined {
  if (value === null || value === undefined || value === "") return null;
  if (value === "RIGHT" || value === "LEFT") return value;
  return undefined;
}

export function parseEncounterBody(value: unknown): EncounterInput | null {
  if (typeof value !== "object" || value === null) return null;
  const body = value as Record<string, unknown>;
  const eye = asEye(body.eye);
  if (eye === undefined) return null;
  if (typeof body.nic !== "string" || typeof body.name !== "string") return null;

  return {
    nic: body.nic,
    name: body.name,
    phone: typeof body.phone === "string" ? body.phone : "",
    eye,
    hospital: typeof body.hospital === "string" ? body.hospital : null,
    lensPower:
      typeof body.lensPower === "string"
        ? body.lensPower
        : body.lensPower === null
          ? null
          : "",
    notes: typeof body.notes === "string" ? body.notes : "",
  };
}

export async function saveDoctorEncounter(
  input: EncounterInput,
): Promise<EncounterSaveResult> {
  const access = await requireStaffApiRole("doctor");
  if (!access.ok) {
    return {
      ok: false,
      error: "Doctor access required.",
      status: access.response.status,
    };
  }

  const nic = normalizeNic(input.nic);
  if (!isValidPatientNic(nic)) {
    return { ok: false, error: "Enter a valid NIC number.", status: 400 };
  }
  if (!input.name.trim()) {
    return { ok: false, error: "Enter the patient's full name.", status: 400 };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_doctor_encounter", {
    p_nic: nic,
    p_name: input.name,
    p_phone: input.phone,
    p_eye: input.eye,
    p_hospital_name: input.hospital,
    p_lens_power: input.lensPower,
    p_notes: input.notes,
  });

  if (error || typeof data !== "string") {
    return { ok: false, error: "Could not save the patient record.", status: 500 };
  }

  const patient = await loadClinicPatient(data);
  if (!patient) {
    return {
      ok: false,
      error: "The patient record was saved but could not be reloaded.",
      status: 500,
    };
  }

  return { ok: true, patient };
}
