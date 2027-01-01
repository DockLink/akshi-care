import { isStaffRole, type StaffRole } from "@/lib/staff-role";

export const MOCK_STAFF_COOKIE = "akshi-mock-staff";

const mockAccounts = [
  {
    email: "doctor@dev.akshi.care",
    password: "DoctorDev123!",
    role: "doctor" as const,
  },
  {
    email: "admin@dev.akshi.care",
    password: "AdminDev123!",
    role: "admin" as const,
  },
];

export function findMockStaffAccount(email: string, password: string) {
  const normalizedEmail = email.trim().toLowerCase();
  return (
    mockAccounts.find(
      (account) =>
        account.email === normalizedEmail && account.password === password,
    ) ?? null
  );
}

export function mockStaffRoleFromCookie(
  value: string | undefined,
): StaffRole | null {
  return isStaffRole(value) ? value : null;
}

export const mockStaffCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  secure: process.env.NODE_ENV === "production",
};
