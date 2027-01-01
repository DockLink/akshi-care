import type { Metadata } from "next";
import type { ReactNode } from "react";
import AuthDocument from "../login/auth-document";

export const metadata: Metadata = {
  title: "Reset password | AKSHI CARE",
  description: "Choose a new password for AKSHI CARE.",
};

export default function ResetPasswordLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <AuthDocument>{children}</AuthDocument>;
}
