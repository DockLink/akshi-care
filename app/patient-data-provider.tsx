"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import {
  getInitialPatientRecords,
  getPatientRecordsSnapshot,
  normalizeNic,
  savePatientRecords,
  subscribeToPatientRecords,
} from "../lib/patient-data";
import type { Eye, FollowUp, PatientNote, PatientRecord } from "../lib/patient-types";

type NewDoctorPatient = {
  nic: string;
  name: string;
  phone: string;
  eye: Eye | null;
  lensPower: string | null;
  hospital: string | null;
  clinicalNote: string;
};

type ConsentSubmission = {
  nic: string;
  name: string;
  phone: string;
  address: string;
  guardianName: string;
  guardianPhone: string;
  guardianNic: string;
};

type PatientData = {
  patients: PatientRecord[];
  createDoctorPatient: (input: NewDoctorPatient) => PatientRecord;
  submitPatientConsent: (input: ConsentSubmission) => PatientRecord;
  updatePatient: (id: string, changes: Partial<Omit<PatientRecord, "id" | "nic">>) => void;
  addFollowUp: (patientId: string, date: string, notes: string) => void;
};

const PatientDataContext = createContext<PatientData | null>(null);

export class PatientHospitalConflictError extends Error {
  constructor(
    readonly nic: string,
    readonly existingHospital: string,
    readonly requestedHospital: string,
  ) {
    super(`NIC ${nic} already has hospital "${existingHospital}", but this form selects "${requestedHospital}". No changes were saved; select the existing hospital or resolve this conflict before retrying.`);
    this.name = "PatientHospitalConflictError";
  }
}

function todayIso() {
  const date = new Date();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function createId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function PatientDataProvider({ children }: { children: ReactNode }) {
  const patients = useSyncExternalStore(
    subscribeToPatientRecords,
    getPatientRecordsSnapshot,
    getInitialPatientRecords,
  );

  const persist = useCallback((next: PatientRecord[]) => {
    savePatientRecords(next);
  }, []);

  const value = useMemo<PatientData>(() => ({
    patients,
    createDoctorPatient: (input) => {
      const nic = normalizeNic(input.nic);
      const existing = patients.find((patient) => normalizeNic(patient.nic) === nic);
      const notes: PatientNote[] = input.clinicalNote.trim()
        ? [{ id: createId("note"), detail: input.clinicalNote.trim(), date: todayIso() }]
        : [];
      const requestedHospital = input.hospital?.trim() || null;
      if (existing) {
        if (
          existing.hospital &&
          requestedHospital &&
          existing.hospital !== requestedHospital
        ) {
          throw new PatientHospitalConflictError(nic, existing.hospital, requestedHospital);
        }

        const updated: PatientRecord = {
          ...existing,
          name: input.name.trim() || existing.name,
          phone: input.phone.trim() || existing.phone,
          eye: input.eye ?? existing.eye,
          lensPower: input.lensPower?.trim() || existing.lensPower,
          hospital: requestedHospital ?? existing.hospital,
          notes: notes.length ? [...existing.notes, ...notes] : existing.notes,
        };
        persist(patients.map((patient) => patient.id === existing.id ? updated : patient));
        return updated;
      }

      const now = new Date();
      const created: PatientRecord = {
        id: createId("patient"),
        nic,
        name: input.name.trim(),
        phone: input.phone.trim(),
        address: "",
        eye: input.eye,
        lensPower: input.lensPower,
        hospital: requestedHospital,
        consent: "Consent pending",
        consentReceived: false,
        status: "Consent pending",
        notes,
        followUps: [],
        createdAt: now.toISOString(),
        surgeryDate: "",
        surgeryTime: "",
        guardianName: "",
        guardianPhone: "",
        guardianNic: "",
      };
      persist([created, ...patients]);
      return created;
    },
    submitPatientConsent: (input) => {
      const nic = normalizeNic(input.nic);
      const existing = patients.find((patient) => normalizeNic(patient.nic) === nic);
      if (existing) {
        const updated: PatientRecord = {
          ...existing,
          name: input.name.trim(),
          phone: input.phone.trim(),
          address: input.address.trim(),
          consent: "Consent received",
          consentReceived: true,
          status: "Awaiting approval",
          guardianName: input.guardianName.trim(),
          guardianPhone: input.guardianPhone.trim(),
          guardianNic: normalizeNic(input.guardianNic),
        };
        persist(patients.map((patient) => patient.id === existing.id ? updated : patient));
        return updated;
      }

      const created: PatientRecord = {
        id: createId("patient"),
        nic,
        name: input.name.trim(),
        phone: input.phone.trim(),
        address: input.address.trim(),
        eye: null,
        lensPower: null,
        hospital: null,
        consent: "Consent received",
        consentReceived: true,
        status: "Awaiting approval",
        notes: [],
        followUps: [],
        createdAt: new Date().toISOString(),
        surgeryDate: "",
        surgeryTime: "",
        guardianName: input.guardianName.trim(),
        guardianPhone: input.guardianPhone.trim(),
        guardianNic: normalizeNic(input.guardianNic),
      };
      persist([created, ...patients]);
      return created;
    },
    updatePatient: (id, changes) => {
      persist(patients.map((patient) =>
        patient.id === id ? { ...patient, ...changes } : patient,
      ));
    },
    addFollowUp: (patientId, date, notes) => {
      const entry: FollowUp = {
        id: createId("follow-up"),
        date,
        notes: notes.trim(),
        createdAt: new Date().toISOString(),
      };
      persist(patients.map((patient) =>
        patient.id === patientId
          ? { ...patient, followUps: [entry, ...patient.followUps] }
          : patient,
      ));
    },
  }), [patients, persist]);

  return <PatientDataContext.Provider value={value}>{children}</PatientDataContext.Provider>;
}

export function usePatientData() {
  const value = useContext(PatientDataContext);
  if (!value) throw new Error("usePatientData must be used within PatientDataProvider.");
  return value;
}
