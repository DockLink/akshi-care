import type { PatientRecord } from "./patient-types";

export const PATIENT_STORAGE_KEY = "akshi-care:patients:v1";

export function readPatientRecords(): unknown | null {
  const stored = window.localStorage.getItem(PATIENT_STORAGE_KEY);
  return stored === null ? null : JSON.parse(stored) as unknown;
}

export function writePatientRecords(records: PatientRecord[]) {
  window.localStorage.setItem(PATIENT_STORAGE_KEY, JSON.stringify(records));
}
