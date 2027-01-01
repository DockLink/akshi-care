import { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { hasValidPasswordRecovery } from "@/lib/password-reset";
import ResetPasswordForm, { InvalidResetLink } from "./reset-password-form";

async function ResetPasswordGate({
  searchParams,
}: {
  searchParams: Promise<{
    code?: string | string[];
    error?: string | string[];
  }>;
}) {
  await io();
  const params = await searchParams;
  const code = typeof params.code === "string" ? params.code : "";

  if (code) {
    redirect(
      `/auth/callback?code=${encodeURIComponent(code)}&next=/reset-password`,
    );
  }

  const recoveryIsValid = await hasValidPasswordRecovery();
  if (!recoveryIsValid || params.error) {
    return <InvalidResetLink />;
  }

  return <ResetPasswordForm />;
}

export default function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{
    code?: string | string[];
    error?: string | string[];
  }>;
}) {
  return (
    <Suspense fallback={<p>Loading reset password...</p>}>
      <ResetPasswordGate searchParams={searchParams} />
    </Suspense>
  );
}
