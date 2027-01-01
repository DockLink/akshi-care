import { Suspense, type ReactNode } from "react";
import { io } from "next/cache";
import { requireStaffRole } from "@/lib/auth";
import { loadDoctorPatients } from "@/lib/doctor-patients";
import { DoctorDataProvider } from "../doctor-data";
import PortalShell from "../portal-shell";

async function DoctorPortalGate({ children }: { children: ReactNode }) {
  await io();
  await requireStaffRole("doctor");
  const patients = await loadDoctorPatients();
  return (
    <DoctorDataProvider initialPatients={patients}>
      <PortalShell>{children}</PortalShell>
    </DoctorDataProvider>
  );
}

export default function DoctorPortalLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p>Loading doctor portal...</p>}>
      <DoctorPortalGate>{children}</DoctorPortalGate>
    </Suspense>
  );
}
