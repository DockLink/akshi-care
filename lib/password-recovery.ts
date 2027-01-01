export const PASSWORD_RECOVERY_COOKIE = "akshi-password-recovery";

export const passwordRecoveryCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  secure: process.env.NODE_ENV === "production",
  maxAge: 15 * 60,
};
