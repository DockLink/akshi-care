import { Suspense, type ReactNode } from "react";
import { requireStaffRole } from "@/lib/auth";
import AdminPortalShell from "../admin-portal";

async function AdminPortalGate({ children }: { children: ReactNode }) {
  await requireStaffRole("admin");
  return <AdminPortalShell>{children}</AdminPortalShell>;
}

export default function PortalLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p>Loading admin portal...</p>}>
      <AdminPortalGate>{children}</AdminPortalGate>
    </Suspense>
  );
}
