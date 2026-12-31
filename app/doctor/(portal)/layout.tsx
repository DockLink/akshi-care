import type { ReactNode } from "react";
import PortalShell from "../portal-shell";

export default function DoctorPortalLayout({ children }: { children: ReactNode }) {
  return <PortalShell>{children}</PortalShell>;
}
