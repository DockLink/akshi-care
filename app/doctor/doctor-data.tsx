"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { usePatientData } from "../patient-data-provider";
import { normalizeNic } from "../../lib/patient-data";
import type { PatientRecord } from "../../lib/patient-types";

export type { Eye, FollowUp, PatientNote } from "../../lib/patient-types";
export type Patient = PatientRecord;

type NewPatient = Pick<Patient, "nic" | "name" | "phone" | "eye" | "lensPower" | "hospital"> & {
  clinicalNote: string;
};

type DoctorData = {
  patients: Patient[];
  draftNic: string;
  setDraftNic: (nic: string) => void;
  findPatientByNic: (nic: string) => Patient | undefined;
  createPatient: (input: NewPatient) => Patient;
  updatePatient: (patientId: string, changes: Partial<Omit<Patient, "id" | "nic">>) => void;
  addFollowUp: (patientId: string, date: string, notes: string) => void;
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

export function DoctorDataProvider({ children }: { children: ReactNode }) {
  const {
    patients,
    createDoctorPatient,
    updatePatient: updatePatientRecord,
    addFollowUp: addPatientFollowUp,
  } = usePatientData();
  const [draftNic, setDraftNic] = useState("");
  const [isDialogOpen, setDialogOpen] = useState(false);
  const [savedPatientId, setSavedPatientId] = useState<string | null>(null);

  const value = useMemo<DoctorData>(() => ({
    patients,
    draftNic,
    setDraftNic,
    findPatientByNic: (nic) =>
      patients.find((patient) => normalizeNic(patient.nic) === normalizeNic(nic)),
    createPatient: (input) => {
      const created = createDoctorPatient(input);
      setDraftNic("");
      setSavedPatientId(created.id);
      return created;
    },
    updatePatient: (patientId, changes) => {
      updatePatientRecord(patientId, changes);
      setSavedPatientId(patientId);
    },
    addFollowUp: addPatientFollowUp,
    isDialogOpen,
    setDialogOpen,
    savedPatientId,
    clearSavedPatient: () => setSavedPatientId(null),
  }), [patients, createDoctorPatient, updatePatientRecord, addPatientFollowUp, draftNic, isDialogOpen, savedPatientId]);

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
