import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  isStaffRole,
  staffHomePath,
  staffLoginPath,
  type StaffRole,
} from "@/lib/staff-role";

export async function getStaffSession() {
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

export async function requireStaffRole(required: StaffRole) {
  const session = await getStaffSession();

  if (!session) {
    redirect(staffLoginPath(required));
  }

  if (session.role !== required) {
    if (session.role) {
      redirect(staffHomePath(session.role));
    }
    redirect(staffLoginPath(required));
  }

  return session;
}
