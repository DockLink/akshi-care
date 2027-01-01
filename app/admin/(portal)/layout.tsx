import { Suspense, type ReactNode } from "react";
import { io } from "next/cache";
import { requireStaffRole } from "@/lib/auth";
import { loadClinicPatients } from "@/lib/clinic-patients";
import { AdminDataProvider } from "../admin-data";
import AdminPortalShell from "../admin-portal";

async function AdminPortalGate({ children }: { children: ReactNode }) {
  await io();
  await requireStaffRole("admin");
  const patients = await loadClinicPatients();
  return (
    <AdminDataProvider initialPatients={patients}>
      <AdminPortalShell>{children}</AdminPortalShell>
    </AdminDataProvider>
  );
}

export default function PortalLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p>Loading admin portal...</p>}>
      <AdminPortalGate>{children}</AdminPortalGate>
    </Suspense>
  );
}
