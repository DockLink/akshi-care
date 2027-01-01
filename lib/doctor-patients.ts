import { createClient } from "@/lib/supabase/server";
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

type PatientRow = {
  id: string;
  nic: string;
  name: string;
  phone: string;
  address: string;
  created_at: string;
  hospitals: HospitalRelation;
  encounters: EncounterRow[] | null;
  follow_ups: FollowUpRow[] | null;
};

function hospitalName(relation: HospitalRelation) {
  if (!relation) return null;
  if (Array.isArray(relation)) return relation[0]?.name ?? null;
  return relation.name;
}

function asEye(value: string | null): Eye | null {
  return value === "RIGHT" || value === "LEFT" ? value : null;
}

function noteDate(createdAt: string) {
  return createdAt.slice(0, 10);
}

function sortByCreatedAtDesc<T extends { created_at: string }>(rows: T[]) {
  return [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function mapDoctorPatient(row: PatientRow): PatientRecord {
  const encounters = sortByCreatedAtDesc(row.encounters ?? []);
  const latest = encounters[0];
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

  return {
    id: row.id,
    nic: row.nic,
    name: row.name,
    phone: row.phone,
    address: row.address,
    eye: asEye(latest?.eye ?? null),
    lensPower: latest?.lens_power?.trim() ? latest.lens_power : null,
    hospital: hospitalName(row.hospitals),
    consent: "Consent pending",
    consentReceived: false,
    status: "Consent pending",
    notes,
    followUps,
    createdAt: row.created_at,
    surgeryDate: "",
    surgeryTime: "",
    guardianName: "",
    guardianPhone: "",
    guardianNic: "",
  };
}

const patientSelect = `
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

export async function loadDoctorPatients(): Promise<PatientRecord[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("patients")
    .select(patientSelect)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error("Could not load doctor patients.");
  }

  return ((data ?? []) as PatientRow[]).map(mapDoctorPatient);
}

export async function loadDoctorPatient(patientId: string): Promise<PatientRecord | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("patients")
    .select(patientSelect)
    .eq("id", patientId)
    .maybeSingle();

  if (error) {
    throw new Error("Could not load the patient record.");
  }

  return data ? mapDoctorPatient(data as PatientRow) : null;
}
