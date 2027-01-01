import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  MOCK_STAFF_COOKIE,
  mockStaffRoleFromCookie,
} from "@/lib/mock-staff";
import {
  isStaffRole,
  staffHomePath,
  staffLoginPath,
  staffNoAccessLoginPath,
  type StaffRole,
} from "@/lib/staff-role";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export type StaffSession = {
  userId: string;
  role: StaffRole | null;
};

async function getMockStaffSession(): Promise<StaffSession | null> {
  const cookieStore = await cookies();
  const role = mockStaffRoleFromCookie(
    cookieStore.get(MOCK_STAFF_COOKIE)?.value,
  );

  if (!role) {
    return cookieStore.has(MOCK_STAFF_COOKIE)
      ? { userId: "mock-staff", role: null }
      : null;
  }

  return { userId: `mock-${role}`, role };
}

export async function getStaffSession(): Promise<StaffSession | null> {
  if (!isSupabaseConfigured()) {
    return getMockStaffSession();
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

  return {
    userId,
    role: isStaffRole(profile?.role) ? profile.role : null,
  };
}

export async function signOutStaffSession() {
  if (!isSupabaseConfigured()) {
    const cookieStore = await cookies();
    cookieStore.delete(MOCK_STAFF_COOKIE);
    return;
  }

  const supabase = await createClient();
  await supabase.auth.signOut();
}

export async function requireStaffRole(required: StaffRole) {
  const session = await getStaffSession();

  if (!session) {
    redirect(staffLoginPath());
  }

  if (!session.role) {
    redirect(staffNoAccessLoginPath());
  }

  if (session.role !== required) {
    redirect(staffHomePath(session.role));
  }

  return session;
}

export async function requireStaffApiRole(required: StaffRole) {
  const session = await getStaffSession();

  if (!session) {
    return {
      ok: false as const,
      response: Response.json({ error: "Sign in required." }, { status: 401 }),
    };
  }

  if (!session.role) {
    await signOutStaffSession();
    return {
      ok: false as const,
      response: Response.json(
        { error: "Your account has no access. Contact the administrator." },
        { status: 401 },
      ),
    };
  }

  if (session.role !== required) {
    return {
      ok: false as const,
      response: Response.json({ error: "Access denied." }, { status: 403 }),
    };
  }

  return { ok: true as const, session };
}
