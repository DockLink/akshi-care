import { createClient } from "@/lib/supabase/client";
import { isStaffRole, type StaffRole } from "@/lib/staff-role";

export async function getSignedInStaffRole(): Promise<StaffRole | null> {
  const supabase = createClient();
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
  requiredRole: StaffRole,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    return { ok: false, error: "Email or password is incorrect." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();

  if (!isStaffRole(profile?.role) || profile.role !== requiredRole) {
    await supabase.auth.signOut();
    return {
      ok: false,
      error:
        requiredRole === "doctor"
          ? "Use your doctor account to continue."
          : "Use your admin account to continue.",
    };
  }

  return { ok: true };
}

export async function signOutStaff() {
  const supabase = createClient();
  await supabase.auth.signOut();
}
