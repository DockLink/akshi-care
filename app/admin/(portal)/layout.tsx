import type { ReactNode } from "react";
import AdminPortalShell from "../admin-portal";

export default function PortalLayout({ children }: { children: ReactNode }) {
  return <AdminPortalShell>{children}</AdminPortalShell>;
}
