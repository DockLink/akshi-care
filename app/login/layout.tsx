import type { Metadata } from "next";
import type { ReactNode } from "react";
import AuthDocument from "./auth-document";

export const metadata: Metadata = {
  title: "Sign in | AKSHI CARE",
  description: "Sign in to AKSHI CARE.",
};

export default function LoginLayout({ children }: { children: ReactNode }) {
  return <AuthDocument>{children}</AuthDocument>;
}
