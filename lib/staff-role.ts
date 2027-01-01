export type StaffRole = "doctor" | "admin";

export const STAFF_LOGIN_PATH = "/login";
export const NO_STAFF_ACCESS_MESSAGE =
  "Your account has no access. Contact the administrator.";
export const INVALID_CREDENTIALS_MESSAGE = "Email or password is incorrect.";
export const NO_STAFF_ACCESS_NOTICE = "no-access";
export const PASSWORD_UPDATED_NOTICE = "password-updated";
export const PASSWORD_UPDATED_MESSAGE = "Password updated. Please sign in.";

export function isStaffRole(value: unknown): value is StaffRole {
  return value === "doctor" || value === "admin";
}

export function staffHomePath(role: StaffRole) {
  return role === "doctor" ? "/doctor" : "/admin";
}

export function staffLoginPath() {
  return STAFF_LOGIN_PATH;
}

export function staffNoAccessLoginPath() {
  return `${STAFF_LOGIN_PATH}?notice=${NO_STAFF_ACCESS_NOTICE}`;
}
