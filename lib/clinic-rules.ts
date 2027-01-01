import { isValidPatientNic, normalizeNic } from "./nic.ts";

export type ClinicPatient = {
  id: string;
  nic: string;
  name: string;
  phone: string;
  address: string;
  eye: "RIGHT" | "LEFT" | null;
  hospital: string | null;
  hasEncounter: boolean;
};

export type ClinicConsent = {
  patientId: string;
  formCode: string;
  name: string;
  phone: string;
  address: string;
  hospital: string | null;
};

export type ClinicApproval = {
  patientId: string;
};

export type ClinicState = {
  patients: ClinicPatient[];
  consents: ClinicConsent[];
  approvals: ClinicApproval[];
};

function keepExisting(next: string | null | undefined, current: string) {
  const value = next?.trim() ?? "";
  return value ? value : current;
}

export function createClinicState(): ClinicState {
  return { patients: [], consents: [], approvals: [] };
}

export function saveDoctorEncounter(
  state: ClinicState,
  input: {
    nic: string;
    name: string;
    phone: string;
    eye: "RIGHT" | "LEFT" | null;
    hospital: string | null;
  },
) {
  const nic = normalizeNic(input.nic);
  if (!isValidPatientNic(nic)) throw new Error("Enter a valid NIC number.");
  if (!input.name.trim()) throw new Error("Enter the patient's full name.");

  const existing = state.patients.find((patient) => patient.nic === nic);
  if (existing) {
    existing.name = keepExisting(input.name, existing.name);
    existing.phone = keepExisting(input.phone, existing.phone);
    existing.eye = input.eye ?? existing.eye;
    existing.hospital = input.hospital?.trim() ? input.hospital.trim() : existing.hospital;
    existing.hasEncounter = true;
    return existing;
  }

  const created: ClinicPatient = {
    id: `patient-${state.patients.length + 1}`,
    nic,
    name: input.name.trim(),
    phone: input.phone.trim(),
    address: "",
    eye: input.eye,
    hospital: input.hospital?.trim() || null,
    hasEncounter: true,
  };
  state.patients.push(created);
  return created;
}

export function lookupHospital(state: ClinicState, nicInput: string) {
  const nic = normalizeNic(nicInput);
  if (!isValidPatientNic(nic)) return null;
  const patient = state.patients.find((entry) => entry.nic === nic);
  if (!patient?.hasEncounter) return null;
  return patient.hospital;
}

export function lookupPrefill(state: ClinicState, nicInput: string) {
  const empty = { name: null, phone: null, hospital: null };
  const nic = normalizeNic(nicInput);
  if (!isValidPatientNic(nic)) return empty;
  const patient = state.patients.find((entry) => entry.nic === nic);
  if (!patient?.hasEncounter) return empty;
  return {
    name: patient.name.trim() || null,
    phone: patient.phone.trim() || null,
    hospital: patient.hospital,
  };
}

export function submitConsent(
  state: ClinicState,
  input: {
    nic: string;
    formCode: string;
    name: string;
    phone: string;
    address: string;
    agreed: boolean;
  },
) {
  const nic = normalizeNic(input.nic);
  if (!input.agreed) throw new Error("Confirm the consent agreement before submitting.");
  if (!isValidPatientNic(nic)) throw new Error("Enter a valid NIC number.");

  let patient = state.patients.find((entry) => entry.nic === nic);
  if (!patient) {
    patient = {
      id: `patient-${state.patients.length + 1}`,
      nic,
      name: input.name.trim(),
      phone: input.phone.trim(),
      address: input.address.trim(),
      eye: null,
      hospital: null,
      hasEncounter: false,
    };
    state.patients.push(patient);
  } else {
    if (!patient.name.trim()) patient.name = input.name.trim();
    if (!patient.phone.trim()) patient.phone = input.phone.trim();
    if (!patient.address.trim()) patient.address = input.address.trim();
  }

  const existing = state.consents.find(
    (consent) => consent.patientId === patient.id && consent.formCode === input.formCode,
  );
  if (existing) {
    return { created: false, patient, consent: existing };
  }

  const consent: ClinicConsent = {
    patientId: patient.id,
    formCode: input.formCode,
    name: input.name.trim(),
    phone: input.phone.trim(),
    address: input.address.trim(),
    hospital: patient.hospital,
  };
  state.consents.push(consent);
  return { created: true, patient, consent };
}

export function patientStatus(state: ClinicState, patientId: string) {
  if (state.approvals.some((approval) => approval.patientId === patientId)) {
    return "Approved";
  }
  if (state.consents.some((consent) => consent.patientId === patientId)) {
    return "Awaiting approval";
  }
  return "Consent pending";
}
