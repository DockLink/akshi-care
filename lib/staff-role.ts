export type StaffRole = "doctor" | "admin";

export function isStaffRole(value: unknown): value is StaffRole {
  return value === "doctor" || value === "admin";
}

export function staffHomePath(role: StaffRole) {
  return role === "doctor" ? "/doctor" : "/admin";
}

export function staffLoginPath(role: StaffRole) {
  return role === "doctor" ? "/doctor/login" : "/admin/login";
}
