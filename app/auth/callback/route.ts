import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  PASSWORD_RECOVERY_COOKIE,
  passwordRecoveryCookieOptions,
} from "@/lib/password-recovery";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

function resetRedirect(request: Request, invalid = false) {
  const url = new URL("/reset-password", request.url);
  if (invalid) url.searchParams.set("error", "invalid");
  return NextResponse.redirect(url);
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const nextPath = requestUrl.searchParams.get("next");

  if (!isSupabaseConfigured() || !code || nextPath !== "/reset-password") {
    return resetRedirect(request, true);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return resetRedirect(request, true);
  }

  const cookieStore = await cookies();
  cookieStore.set(
    PASSWORD_RECOVERY_COOKIE,
    "1",
    passwordRecoveryCookieOptions,
  );

  const response = resetRedirect(request);
  response.cookies.set(
    PASSWORD_RECOVERY_COOKIE,
    "1",
    passwordRecoveryCookieOptions,
  );
  return response;
}
