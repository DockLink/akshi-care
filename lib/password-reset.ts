"use server";

import { cookies, headers } from "next/headers";
import { PASSWORD_RECOVERY_COOKIE } from "@/lib/password-recovery";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

const RESET_SENT_MESSAGE =
  "If an account exists for this email, we sent a reset link.";
const RATE_LIMIT_MESSAGE = "Please wait and try again.";
const RESET_UNAVAILABLE_MESSAGE =
  "Password reset is unavailable until sign-in is connected.";
const INVALID_LINK_MESSAGE = "This link is no longer valid";
const PASSWORD_UPDATE_FAILED_MESSAGE =
  "The password could not be updated. Please request a new reset link.";

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isRateLimitError(error: { status?: number; message?: string } | null) {
  if (!error) return false;
  if (error.status === 429) return true;
  return /rate limit|too many/i.test(error.message ?? "");
}

async function getRequestOrigin() {
  const headerStore = await headers();
  const host =
    headerStore.get("x-forwarded-host") ?? headerStore.get("host") ?? "";
  const protocol = headerStore.get("x-forwarded-proto") ?? "http";
  return `${protocol}://${host}`;
}

export async function hasValidPasswordRecovery() {
  if (!isSupabaseConfigured()) return false;

  const cookieStore = await cookies();
  if (cookieStore.get(PASSWORD_RECOVERY_COOKIE)?.value !== "1") {
    return false;
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  return !error && typeof userId === "string" && Boolean(userId);
}

export async function requestPasswordReset(
  email: string,
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const trimmedEmail = email.trim();

  if (!trimmedEmail || !isValidEmail(trimmedEmail)) {
    return { ok: false, error: "Enter a valid email address." };
  }

  if (!isSupabaseConfigured()) {
    return { ok: false, error: RESET_UNAVAILABLE_MESSAGE };
  }

  const origin = await getRequestOrigin();
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
    redirectTo: `${origin}/reset-password`,
  });

  if (isRateLimitError(error)) {
    return { ok: false, error: RATE_LIMIT_MESSAGE };
  }

  return { ok: true, message: RESET_SENT_MESSAGE };
}

export async function updatePassword(
  password: string,
  confirmPassword: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (password.length < 8) {
    return { ok: false, error: "Password must be at least 8 characters." };
  }

  if (password !== confirmPassword) {
    return { ok: false, error: "Passwords do not match." };
  }

  if (!(await hasValidPasswordRecovery())) {
    return { ok: false, error: INVALID_LINK_MESSAGE };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });

  if (isRateLimitError(error)) {
    return { ok: false, error: RATE_LIMIT_MESSAGE };
  }

  if (error) {
    return { ok: false, error: PASSWORD_UPDATE_FAILED_MESSAGE };
  }

  await supabase.auth.signOut();
  const cookieStore = await cookies();
  cookieStore.delete(PASSWORD_RECOVERY_COOKIE);
  return { ok: true };
}
