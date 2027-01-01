"use server";

import { cookies } from "next/headers";
import {
  findMockStaffAccount,
  MOCK_STAFF_COOKIE,
  mockStaffCookieOptions,
  mockStaffRoleFromCookie,
} from "@/lib/mock-staff";
import {
  INVALID_CREDENTIALS_MESSAGE,
  isStaffRole,
  NO_STAFF_ACCESS_MESSAGE,
  type StaffRole,
} from "@/lib/staff-role";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export async function getSignedInStaffRole(): Promise<StaffRole | null> {
  if (!isSupabaseConfigured()) {
    const cookieStore = await cookies();
    return mockStaffRoleFromCookie(cookieStore.get(MOCK_STAFF_COOKIE)?.value);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  if (error || typeof userId !== "string" || !userId) {
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();

  return isStaffRole(profile?.role) ? profile.role : null;
}

export async function signInStaff(
  email: string,
  password: string,
): Promise<{ ok: true; role: StaffRole } | { ok: false; error: string }> {
  if (!isSupabaseConfigured()) {
    const account = findMockStaffAccount(email, password);
    if (!account) {
      return { ok: false, error: INVALID_CREDENTIALS_MESSAGE };
    }

    const cookieStore = await cookies();
    cookieStore.set(MOCK_STAFF_COOKIE, account.role, mockStaffCookieOptions);
    return { ok: true, role: account.role };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    return { ok: false, error: INVALID_CREDENTIALS_MESSAGE };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!isStaffRole(profile?.role)) {
    await supabase.auth.signOut();
    return { ok: false, error: NO_STAFF_ACCESS_MESSAGE };
  }

  return { ok: true, role: profile.role };
}

export async function signOutStaff() {
  if (!isSupabaseConfigured()) {
    const cookieStore = await cookies();
    cookieStore.delete(MOCK_STAFF_COOKIE);
    return;
  }

  const supabase = await createClient();
  await supabase.auth.signOut();
}
