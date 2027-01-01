"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import {
  approveAdminPatient,
  saveAdminSchedule,
  updateAdminPatient,
} from "../../lib/admin-actions";
import type { PatientRecord } from "../../lib/patient-types";

export type { ApprovalStatus, Eye, FollowUp, PatientNote } from "../../lib/patient-types";

export type AdminPatient = Pick<PatientRecord,
  | "id"
  | "name"
  | "nic"
  | "phone"
  | "address"
  | "hospital"
  | "eye"
  | "lensPower"
  | "consentReceived"
  | "status"
  | "notes"
  | "followUps"
  | "createdAt"
  | "surgeryDate"
  | "surgeryTime"
  | "guardianName"
  | "guardianPhone"
  | "guardianNic"
  | "hospitalMismatch"
  | "phoneMismatch"
  | "consentHospital"
>;

type AdminData = {
  patients: AdminPatient[];
  isDialogOpen: boolean;
  setDialogOpen: (open: boolean) => void;
  updateSchedule: (id: string, surgeryDate: string, surgeryTime: string) => void;
  saveApproval: (id: string) => Promise<void>;
  updatePatient: (id: string, changes: Partial<Omit<PatientRecord, "id" | "nic">>) => void;
};

const AdminDataContext = createContext<AdminData | null>(null);

function replacePatient(patients: AdminPatient[], patient: AdminPatient) {
  return patients.map((entry) => (entry.id === patient.id ? patient : entry));
}

export function AdminDataProvider({
  children,
  initialPatients,
}: {
  children: ReactNode;
  initialPatients: AdminPatient[];
}) {
  const [patients, setPatients] = useState(initialPatients);
  const [isDialogOpen, setDialogOpen] = useState(false);

  const value = useMemo<AdminData>(() => ({
    patients,
    isDialogOpen,
    setDialogOpen,
    updateSchedule: (id, surgeryDate, surgeryTime) => {
      setPatients((current) =>
        current.map((patient) =>
          patient.id === id ? { ...patient, surgeryDate, surgeryTime } : patient,
        ),
      );
      void saveAdminSchedule(id, surgeryDate, surgeryTime).then((saved) => {
        setPatients((current) => replacePatient(current, saved));
      });
    },
    saveApproval: async (id) => {
      const saved = await approveAdminPatient(id);
      setPatients((current) => replacePatient(current, saved));
    },
    updatePatient: (id, changes) => {
      setPatients((current) =>
        current.map((patient) => (patient.id === id ? { ...patient, ...changes } : patient)),
      );
      void updateAdminPatient(id, changes).then((saved) => {
        setPatients((current) => replacePatient(current, saved));
      });
    },
  }), [patients, isDialogOpen]);

  return <AdminDataContext.Provider value={value}>{children}</AdminDataContext.Provider>;
}

export function useAdminData() {
  const value = useContext(AdminDataContext);
  if (!value) throw new Error("useAdminData must be used within AdminDataProvider.");
  return value;
}

export const hospitals = [
  "Durdans Hospital",
  "Golden Key",
  "Nine Wells",
  "Asiri Kandy",
  "Venus Hospital Avissawella",
  "Hospital not configured",
];

export const clinicalHospitals = [
  "Durdans Hospital",
  "Golden Key",
  "Nine Wells",
  "Asiri Kandy",
  "Venus Hospital Avissawella",
];

export const usualSurgeryDays: Record<string, number> = {
  "Durdans Hospital": 3,
  "Golden Key": 1,
  "Nine Wells": 1,
  "Asiri Kandy": 6,
};

export function localDateIso(date: Date) {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatAdminDate(value: string) {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
}

export function formatAdminTime(value: string) {
  if (!value) return "";
  const [hours, minutes] = value.split(":").map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function formatLensPower(value: string | null) {
  return value ? `${value} D` : "Not recorded";
}

export function getApprovalBlockReason(
  patient: Pick<AdminPatient, "eye" | "surgeryDate" | "surgeryTime">,
  today: string,
) {
  if (!patient.eye) return "Record the patient's eye before approving.";
  if (!patient.surgeryDate || !patient.surgeryTime) {
    return "Complete the surgery schedule before approving.";
  }
  if (patient.surgeryDate < today) return "Choose today or a future surgery date.";
  return "";
}

export function getApprovalActionState(
  patient: Pick<AdminPatient, "status" | "eye" | "surgeryDate" | "surgeryTime">,
  today: string,
) {
  if (patient.status === "Approved") {
    return {
      disabled: true,
      label: "Approved",
      reason: "This surgery is already approved.",
      tone: "approved" as const,
    };
  }
  if (patient.status === "Consent pending") {
    return {
      disabled: true,
      label: "Approve",
      reason: "Waiting for patient consent.",
      tone: "pending" as const,
    };
  }
  const reason = getApprovalBlockReason(patient, today);
  if (reason) {
    return {
      disabled: true,
      label: "Approve",
      reason,
      tone: "incomplete" as const,
    };
  }
  return {
    disabled: false,
    label: "Approve",
    reason: "",
    tone: "ready" as const,
  };
}

export function getUnusualSurgeryDayWarning(patient: Pick<AdminPatient, "hospital" | "surgeryDate">) {
  const usualDay = patient.hospital ? usualSurgeryDays[patient.hospital] : undefined;
  const selectedDay = patient.surgeryDate
    ? new Date(`${patient.surgeryDate}T12:00:00`).getDay()
    : undefined;
  if (usualDay === undefined || selectedDay === undefined || usualDay === selectedDay) return "";
  const usualDayName = new Intl.DateTimeFormat("en-US", { weekday: "long" }).format(new Date(2026, 0, 4 + usualDay));
  const selectedDayName = new Intl.DateTimeFormat("en-US", { weekday: "long" }).format(
    new Date(`${patient.surgeryDate}T12:00:00`),
  );
  return `This date is not the usual surgery day for ${patient.hospital} (${usualDayName}). Selected: ${selectedDayName}. You can still continue.`;
}
