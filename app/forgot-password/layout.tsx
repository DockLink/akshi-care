import type { Metadata } from "next";
import type { ReactNode } from "react";
import AuthDocument from "../login/auth-document";

export const metadata: Metadata = {
  title: "Forgot password | AKSHI CARE",
  description: "Request a password reset link for AKSHI CARE.",
};

export default function ForgotPasswordLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <AuthDocument>{children}</AuthDocument>;
}
