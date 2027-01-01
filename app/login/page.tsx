import { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { getStaffSession } from "@/lib/auth";
import {
  NO_STAFF_ACCESS_MESSAGE,
  NO_STAFF_ACCESS_NOTICE,
  PASSWORD_UPDATED_MESSAGE,
  PASSWORD_UPDATED_NOTICE,
  staffHomePath,
  staffNoAccessLoginPath,
} from "@/lib/staff-role";
import LoginForm from "./login-form";

async function LoginGate({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string | string[] }>;
}) {
  await io();
  const session = await getStaffSession();

  if (session?.role) {
    redirect(staffHomePath(session.role));
  }

  if (session && !session.role) {
    redirect(staffNoAccessLoginPath());
  }

  const notice = (await searchParams).notice;
  const initialError =
    notice === NO_STAFF_ACCESS_NOTICE ? NO_STAFF_ACCESS_MESSAGE : "";
  const initialNotice =
    notice === PASSWORD_UPDATED_NOTICE ? PASSWORD_UPDATED_MESSAGE : "";

  return <LoginForm initialError={initialError} initialNotice={initialNotice} />;
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<p>Loading sign in...</p>}>
      <LoginGate searchParams={searchParams} />
    </Suspense>
  );
}
