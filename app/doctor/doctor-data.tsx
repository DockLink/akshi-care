"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import {
  addDoctorFollowUp,
  saveDoctorPatient,
  updateDoctorPatient,
  type DoctorPatientEditInput,
  type NewDoctorPatientInput,
} from "../../lib/doctor-actions";
import { normalizeNic } from "../../lib/patient-data";
import type { PatientRecord } from "../../lib/patient-types";

export type { Eye, FollowUp, PatientNote } from "../../lib/patient-types";
export type Patient = PatientRecord;

type NewPatient = NewDoctorPatientInput;

type DoctorData = {
  patients: Patient[];
  draftNic: string;
  setDraftNic: (nic: string) => void;
  findPatientByNic: (nic: string) => Patient | undefined;
  createPatient: (input: NewPatient) => Promise<Patient>;
  updatePatient: (patientId: string, changes: DoctorPatientEditInput) => Promise<Patient>;
  addFollowUp: (patientId: string, date: string, notes: string) => Promise<Patient>;
  isDialogOpen: boolean;
  setDialogOpen: (open: boolean) => void;
  savedPatientId: string | null;
  clearSavedPatient: () => void;
};

const DoctorDataContext = createContext<DoctorData | null>(null);

function formatDate(value: string) {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
}

function replacePatient(patients: Patient[], patient: Patient) {
  const exists = patients.some((entry) => entry.id === patient.id);
  return exists
    ? patients.map((entry) => (entry.id === patient.id ? patient : entry))
    : [patient, ...patients];
}

export function DoctorDataProvider({
  children,
  initialPatients,
}: {
  children: ReactNode;
  initialPatients: Patient[];
}) {
  const [patients, setPatients] = useState(initialPatients);
  const [draftNic, setDraftNic] = useState("");
  const [isDialogOpen, setDialogOpen] = useState(false);
  const [savedPatientId, setSavedPatientId] = useState<string | null>(null);

  const value = useMemo<DoctorData>(() => ({
    patients,
    draftNic,
    setDraftNic,
    findPatientByNic: (nic) =>
      patients.find((patient) => normalizeNic(patient.nic) === normalizeNic(nic)),
    createPatient: async (input) => {
      const result = await saveDoctorPatient(input);
      if (!result.ok) throw new Error(result.error);
      setPatients((current) => replacePatient(current, result.patient));
      setDraftNic("");
      setSavedPatientId(result.patient.id);
      return result.patient;
    },
    updatePatient: async (patientId, changes) => {
      const result = await updateDoctorPatient(patientId, changes);
      if (!result.ok) throw new Error(result.error);
      setPatients((current) => replacePatient(current, result.patient));
      setSavedPatientId(patientId);
      return result.patient;
    },
    addFollowUp: async (patientId, date, notes) => {
      const result = await addDoctorFollowUp(patientId, date, notes);
      if (!result.ok) throw new Error(result.error);
      setPatients((current) => replacePatient(current, result.patient));
      return result.patient;
    },
    isDialogOpen,
    setDialogOpen,
    savedPatientId,
    clearSavedPatient: () => setSavedPatientId(null),
  }), [patients, draftNic, isDialogOpen, savedPatientId]);

  return <DoctorDataContext.Provider value={value}>{children}</DoctorDataContext.Provider>;
}

export function useDoctorData() {
  const value = useContext(DoctorDataContext);
  if (!value) throw new Error("useDoctorData must be used within DoctorDataProvider.");
  return value;
}

export function formatPatientDate(value: string) {
  return formatDate(value);
}
