import { createClient } from "@/lib/supabase/server";
import { digitsOnlyPhone } from "@/lib/nic";
import type { Eye, FollowUp, PatientNote, PatientRecord } from "@/lib/patient-types";

type HospitalRelation = { name: string } | { name: string }[] | null;

type EncounterRow = {
  id: string;
  eye: string | null;
  lens_power: string | null;
  notes: string;
  created_at: string;
};

type FollowUpRow = {
  id: string;
  date: string;
  notes: string;
  created_at: string;
};

type ConsentRow = {
  patient_name: string;
  patient_phone: string;
  address: string;
  guardian_name: string;
  guardian_phone: string;
  guardian_nic: string;
  submitted_at: string;
  hospitals: HospitalRelation;
};

type ApprovalRow = {
  surgery_date: string;
  surgery_time: string;
};

type PatientRow = {
  id: string;
  nic: string;
  name: string;
  phone: string;
  address: string;
  eye?: string | null;
  created_at: string;
  surgery_date?: string | null;
  surgery_time?: string | null;
  hospitals: HospitalRelation;
  encounters: EncounterRow[] | null;
  follow_ups: FollowUpRow[] | null;
  consent_submissions: ConsentRow[] | null;
  approvals: ApprovalRow | ApprovalRow[] | null;
};

function hospitalName(relation: HospitalRelation) {
  if (!relation) return null;
  if (Array.isArray(relation)) return relation[0]?.name ?? null;
  return relation.name;
}

function asEye(value: string | null | undefined): Eye | null {
  return value === "RIGHT" || value === "LEFT" ? value : null;
}

function noteDate(createdAt: string) {
  return createdAt.slice(0, 10);
}

function sortByCreatedAtDesc<T extends { created_at: string }>(rows: T[]) {
  return [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

function latestConsent(rows: ConsentRow[] | null) {
  if (!rows?.length) return null;
  return [...rows].sort((a, b) => b.submitted_at.localeCompare(a.submitted_at))[0];
}

function approvalRow(value: ApprovalRow | ApprovalRow[] | null) {
  if (!value) return null;
  return Array.isArray(value) ? value[0] ?? null : value;
}

function timeValue(value: string | null | undefined) {
  if (!value) return "";
  return value.slice(0, 5);
}

export function mapClinicPatient(row: PatientRow): PatientRecord {
  const encounters = sortByCreatedAtDesc(row.encounters ?? []);
  const latest = encounters[0];
  const consent = latestConsent(row.consent_submissions);
  const approval = approvalRow(row.approvals);
  const doctorHospital = hospitalName(row.hospitals);
  const consentHospital = hospitalName(consent?.hospitals ?? null);
  const notes: PatientNote[] = encounters
    .filter((encounter) => encounter.notes.trim())
    .map((encounter) => ({
      id: encounter.id,
      detail: encounter.notes,
      date: noteDate(encounter.created_at),
    }));
  const followUps: FollowUp[] = sortByCreatedAtDesc(row.follow_ups ?? []).map((followUp) => ({
    id: followUp.id,
    date: followUp.date,
    notes: followUp.notes,
    createdAt: followUp.created_at,
  }));

  const doctorPhone = row.phone.trim();
  const consentPhone = consent?.patient_phone.trim() ?? "";
  const phoneMismatch = Boolean(
    doctorPhone &&
      consentPhone &&
      digitsOnlyPhone(doctorPhone) !== digitsOnlyPhone(consentPhone),
  );
  const hospitalMismatch = Boolean(
    consent && doctorHospital !== consentHospital,
  );

  return {
    id: row.id,
    nic: row.nic,
    name: row.name.trim() || consent?.patient_name || "",
    phone: doctorPhone || consentPhone,
    address: row.address.trim() || consent?.address || "",
    eye: asEye(row.eye ?? null) ?? asEye(latest?.eye ?? null),
    lensPower: latest?.lens_power?.trim() ? latest.lens_power : null,
    hospital: doctorHospital,
    consent: consent ? "Consent received" : "Consent pending",
    consentReceived: Boolean(consent),
    status: approval
      ? "Approved"
      : consent
        ? "Awaiting approval"
        : "Consent pending",
    notes,
    followUps,
    createdAt: row.created_at,
    surgeryDate: approval?.surgery_date ?? row.surgery_date ?? "",
    surgeryTime: timeValue(approval?.surgery_time ?? row.surgery_time),
    guardianName: consent?.guardian_name ?? "",
    guardianPhone: consent?.guardian_phone ?? "",
    guardianNic: consent?.guardian_nic ?? "",
    hospitalMismatch,
    phoneMismatch,
    consentHospital,
  };
}

const patientSelect = `
  id,
  nic,
  name,
  phone,
  address,
  eye,
  created_at,
  surgery_date,
  surgery_time,
  hospitals ( name ),
  encounters ( id, eye, lens_power, notes, created_at ),
  follow_ups ( id, date, notes, created_at ),
  consent_submissions (
    patient_name,
    patient_phone,
    address,
    guardian_name,
    guardian_phone,
    guardian_nic,
    submitted_at,
    hospitals ( name )
  ),
  approvals ( surgery_date, surgery_time )
`;

const legacyPatientSelect = `
  id,
  nic,
  name,
  phone,
  address,
  created_at,
  hospitals ( name ),
  encounters ( id, eye, lens_power, notes, created_at ),
  follow_ups ( id, date, notes, created_at )
`;

function isMissingSchemaError(message: string) {
  return /column|relationship|schema cache|does not exist/i.test(message);
}

export async function loadClinicPatients(): Promise<PatientRecord[]> {
  const supabase = await createClient();
  const current = await supabase
    .from("patients")
    .select(patientSelect)
    .order("created_at", { ascending: false });

  if (!current.error) {
    return ((current.data ?? []) as PatientRow[]).map(mapClinicPatient);
  }

  if (!isMissingSchemaError(current.error.message)) {
    console.error("Could not load patient records.", current.error.message);
    throw new Error("Could not load patient records.");
  }

  const legacy = await supabase
    .from("patients")
    .select(legacyPatientSelect)
    .order("created_at", { ascending: false });

  if (legacy.error) {
    console.error("Could not load patient records.", legacy.error.message);
    throw new Error("Could not load patient records.");
  }

  return ((legacy.data ?? []) as PatientRow[]).map(mapClinicPatient);
}

export async function loadClinicPatient(patientId: string): Promise<PatientRecord | null> {
  const supabase = await createClient();
  const current = await supabase
    .from("patients")
    .select(patientSelect)
    .eq("id", patientId)
    .maybeSingle();

  if (!current.error) {
    return current.data ? mapClinicPatient(current.data as PatientRow) : null;
  }

  if (!isMissingSchemaError(current.error.message)) {
    throw new Error("Could not load the patient record.");
  }

  const legacy = await supabase
    .from("patients")
    .select(legacyPatientSelect)
    .eq("id", patientId)
    .maybeSingle();

  if (legacy.error) {
    throw new Error("Could not load the patient record.");
  }

  return legacy.data ? mapClinicPatient(legacy.data as PatientRow) : null;
}
