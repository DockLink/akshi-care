import { PATIENT_STORAGE_KEY, readPatientRecords, writePatientRecords } from "./patient-storage";
import type { PatientRecord } from "./patient-types";
import { isValidPatientNic, normalizeNic } from "./nic";

export { isValidPatientNic, normalizeNic };

const initialPatientRecords: PatientRecord[] = [
  {
    id: "nimali",
    nic: "000000001234",
    name: "Nimali Perera",
    phone: "071 000 0123",
    address: "",
    eye: "RIGHT",
    lensPower: "21.50",
    hospital: "Durdans Hospital",
    consent: "Consent received",
    consentReceived: true,
    status: "Awaiting approval",
    notes: [{ id: "nimali-note", detail: "Hospital and eye recorded.", date: "2026-12-22" }],
    followUps: [
      { id: "nimali-follow-up-1", date: "2026-12-22", notes: "Reviewed readiness for the next appointment.", createdAt: "2026-12-22T10:00:00" },
      { id: "nimali-follow-up-2", date: "2026-12-15", notes: "Confirmed the hospital preference.", createdAt: "2026-12-15T10:00:00" },
    ],
    createdAt: "2026-12-28T10:00:00",
    surgeryDate: "2027-01-06",
    surgeryTime: "20:00",
    guardianName: "Kamal Perera",
    guardianPhone: "071 000 1123",
    guardianNic: "000000001235",
    hospitalMismatch: false,
    phoneMismatch: false,
    consentHospital: "Durdans Hospital",
  },
  {
    id: "ravi",
    nic: "000000002345",
    name: "Ravi de Silva",
    phone: "071 000 0234",
    address: "",
    eye: null,
    lensPower: null,
    hospital: "Golden Key",
    consent: "Consent pending",
    consentReceived: false,
    status: "Consent pending",
    notes: [{ id: "ravi-note", detail: "Initial assessment recorded.", date: "2026-12-22" }],
    followUps: [],
    createdAt: "2026-12-27T10:00:00",
    surgeryDate: "",
    surgeryTime: "",
    guardianName: "",
    guardianPhone: "",
    guardianNic: "",
    hospitalMismatch: false,
    phoneMismatch: false,
    consentHospital: null,
  },
  {
    id: "meena",
    nic: "000000003456",
    name: "Meena Rajan",
    phone: "071 000 0345",
    address: "",
    eye: null,
    lensPower: null,
    hospital: "Nine Wells",
    consent: "Consent received",
    consentReceived: true,
    status: "Approved",
    notes: [],
    followUps: [],
    createdAt: "2026-12-26T10:00:00",
    surgeryDate: "2027-01-11",
    surgeryTime: "20:00",
    guardianName: "Siva Rajan",
    guardianPhone: "071 000 1345",
    guardianNic: "000000003457",
    hospitalMismatch: false,
    phoneMismatch: false,
    consentHospital: "Nine Wells",
  },
  {
    id: "anjali",
    nic: "000000005678",
    name: "Anjali Fernando",
    phone: "071 000 0456",
    address: "",
    eye: "LEFT",
    lensPower: null,
    hospital: "Durdans Hospital",
    consent: "Consent received",
    consentReceived: true,
    status: "Awaiting approval",
    notes: [],
    followUps: [],
    createdAt: "2026-12-25T10:00:00",
    surgeryDate: "",
    surgeryTime: "",
    guardianName: "Nimal Fernando",
    guardianPhone: "071 000 1456",
    guardianNic: "000000005679",
    hospitalMismatch: false,
    phoneMismatch: false,
    consentHospital: "Durdans Hospital",
  },
  {
    id: "suresh",
    nic: "000000006789",
    name: "Suresh Kumar",
    phone: "071 000 0567",
    address: "",
    eye: null,
    lensPower: null,
    hospital: "Venus Hospital Avissawella",
    consent: "Consent pending",
    consentReceived: false,
    status: "Consent pending",
    notes: [],
    followUps: [],
    createdAt: "2026-12-24T10:00:00",
    surgeryDate: "",
    surgeryTime: "",
    guardianName: "",
    guardianPhone: "",
    guardianNic: "",
    hospitalMismatch: false,
    phoneMismatch: false,
    consentHospital: null,
  },
];

let patientRecordsSnapshot = initialPatientRecords;
let hasLoadedPatientRecords = false;
const patientRecordSubscribers = new Set<() => void>();

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isPatientNote(value: unknown) {
  return isObject(value) &&
    typeof value.id === "string" &&
    typeof value.detail === "string" &&
    typeof value.date === "string";
}

function isFollowUp(value: unknown) {
  return isObject(value) &&
    typeof value.id === "string" &&
    typeof value.date === "string" &&
    typeof value.notes === "string" &&
    typeof value.createdAt === "string";
}

function isOptionalString(value: unknown) {
  return value === undefined || typeof value === "string";
}

function isPatientRecord(value: unknown): value is PatientRecord {
  return isObject(value) &&
    typeof value.id === "string" &&
    typeof value.nic === "string" &&
    typeof value.name === "string" &&
    typeof value.phone === "string" &&
    typeof value.address === "string" &&
    (value.eye === null || value.eye === "RIGHT" || value.eye === "LEFT") &&
    (value.lensPower === null || typeof value.lensPower === "string") &&
    (value.hospital === null || typeof value.hospital === "string") &&
    (value.consent === "Consent received" || value.consent === "Consent pending") &&
    typeof value.consentReceived === "boolean" &&
    (value.status === "Awaiting approval" ||
      value.status === "Consent pending" ||
      value.status === "Approved") &&
    Array.isArray(value.notes) && value.notes.every(isPatientNote) &&
    Array.isArray(value.followUps) && value.followUps.every(isFollowUp) &&
    typeof value.createdAt === "string" &&
    typeof value.surgeryDate === "string" &&
    typeof value.surgeryTime === "string" &&
    isOptionalString(value.guardianName) &&
    isOptionalString(value.guardianPhone) &&
    isOptionalString(value.guardianNic);
}

function canonicalHospitalName(hospital: string | null) {
  if (hospital === "FOURTH HOSPITAL NAME") return "Asiri Kandy";
  if (hospital === "Venus Hospital") return "Venus Hospital Avissawella";
  return hospital;
}

function normalizePatientRecord(value: PatientRecord): PatientRecord {
  const record = value as PatientRecord & {
    guardianName?: string;
    guardianPhone?: string;
    guardianNic?: string;
  };
  return {
    ...record,
    hospital: canonicalHospitalName(record.hospital),
    guardianName: typeof record.guardianName === "string" ? record.guardianName : "",
    guardianPhone: typeof record.guardianPhone === "string" ? record.guardianPhone : "",
    guardianNic: typeof record.guardianNic === "string" ? record.guardianNic : "",
    hospitalMismatch: Boolean(record.hospitalMismatch),
    phoneMismatch: Boolean(record.phoneMismatch),
    consentHospital: typeof record.consentHospital === "string" ? record.consentHospital : null,
  };
}

export function loadPatientRecords(): PatientRecord[] {
  const stored = readPatientRecords();
  if (stored === null) {
    writePatientRecords(initialPatientRecords);
    return initialPatientRecords;
  }
  if (!Array.isArray(stored) || !stored.every(isPatientRecord)) {
    throw new Error("Stored patient records have an unsupported format.");
  }
  const records = stored.map(normalizePatientRecord);
  if (records.some((record, index) => record.hospital !== stored[index].hospital)) {
    writePatientRecords(records);
  }
  return records;
}

export function savePatientRecords(records: PatientRecord[]) {
  writePatientRecords(records);
  patientRecordsSnapshot = records;
  hasLoadedPatientRecords = true;
  patientRecordSubscribers.forEach((subscriber) => subscriber());
}

export function getInitialPatientRecords() {
  return initialPatientRecords;
}

export function getPatientRecordsSnapshot() {
  return patientRecordsSnapshot;
}

export function subscribeToPatientRecords(subscriber: () => void) {
  patientRecordSubscribers.add(subscriber);
  if (typeof window === "undefined") {
    return () => patientRecordSubscribers.delete(subscriber);
  }
  const handleStorage = (event: StorageEvent) => {
    if (event.key !== PATIENT_STORAGE_KEY && event.key !== null) return;
    patientRecordsSnapshot = loadPatientRecords();
    hasLoadedPatientRecords = true;
    subscriber();
  };
  window.addEventListener("storage", handleStorage);
  if (!hasLoadedPatientRecords) {
    patientRecordsSnapshot = loadPatientRecords();
    hasLoadedPatientRecords = true;
    subscriber();
  }
  return () => {
    window.removeEventListener("storage", handleStorage);
    patientRecordSubscribers.delete(subscriber);
  };
}
