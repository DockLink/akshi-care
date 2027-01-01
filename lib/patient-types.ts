export type Eye = "RIGHT" | "LEFT";
export type ApprovalStatus = "Awaiting approval" | "Consent pending" | "Approved";

export type PatientNote = {
  id: string;
  detail: string;
  date: string;
};

export type FollowUp = {
  id: string;
  date: string;
  notes: string;
  createdAt: string;
};

export type PatientRecord = {
  id: string;
  nic: string;
  name: string;
  phone: string;
  address: string;
  eye: Eye | null;
  lensPower: string | null;
  hospital: string | null;
  consent: "Consent received" | "Consent pending";
  consentReceived: boolean;
  status: ApprovalStatus;
  notes: PatientNote[];
  followUps: FollowUp[];
  createdAt: string;
  surgeryDate: string;
  surgeryTime: string;
  guardianName: string;
  guardianPhone: string;
  guardianNic: string;
  hospitalMismatch: boolean;
  phoneMismatch: boolean;
  consentHospital: string | null;
};
