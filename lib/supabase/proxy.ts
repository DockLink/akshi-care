import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  MOCK_STAFF_COOKIE,
  mockStaffRoleFromCookie,
} from "@/lib/mock-staff";
import {
  isStaffRole,
  STAFF_LOGIN_PATH,
  staffHomePath,
  type StaffRole,
} from "@/lib/staff-role";
import { isSupabaseConfigured } from "@/lib/supabase/config";

function copySessionCookies(from: NextResponse, to: NextResponse) {
  from.cookies.getAll().forEach((cookie) => {
    to.cookies.set(cookie);
  });
  for (const header of ["cache-control", "expires", "pragma"]) {
    const value = from.headers.get(header);
    if (value) to.headers.set(header, value);
  }
  return to;
}

function redirectTo(request: NextRequest, pathname: string, search = "") {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = search;
  return url;
}

function isOldStaffLoginPath(pathname: string) {
  return pathname === "/doctor/login" || pathname === "/admin/login";
}

function isDoctorPath(pathname: string) {
  return pathname === "/doctor" || pathname.startsWith("/doctor/");
}

function isAdminPath(pathname: string) {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}

function isStaffConsentFormsApi(pathname: string) {
  return pathname === "/api/consent-forms" || pathname.startsWith("/api/consent-forms/");
}

function isProtectedStaffPath(pathname: string) {
  return (
    isDoctorPath(pathname) ||
    isAdminPath(pathname) ||
    isStaffConsentFormsApi(pathname)
  );
}

type SessionState = {
  isSignedIn: boolean;
  role: StaffRole | null;
};

async function gateStaffRequest(
  request: NextRequest,
  sessionResponse: NextResponse,
  session: SessionState,
  signOut: () => Promise<NextResponse> | NextResponse,
) {
  const pathname = request.nextUrl.pathname;

  if (isOldStaffLoginPath(pathname)) {
    return copySessionCookies(
      sessionResponse,
      NextResponse.redirect(redirectTo(request, STAFF_LOGIN_PATH)),
    );
  }

  if (pathname === STAFF_LOGIN_PATH && session.isSignedIn && session.role) {
    return copySessionCookies(
      sessionResponse,
      NextResponse.redirect(redirectTo(request, staffHomePath(session.role))),
    );
  }

  if (pathname === STAFF_LOGIN_PATH && session.isSignedIn && !session.role) {
    const signedOutResponse = await signOut();
    return copySessionCookies(
      signedOutResponse,
      NextResponse.redirect(
        redirectTo(request, STAFF_LOGIN_PATH, "?notice=no-access"),
      ),
    );
  }

  if (!isProtectedStaffPath(pathname)) {
    return sessionResponse;
  }

  if (!session.isSignedIn) {
    if (isStaffConsentFormsApi(pathname)) {
      return copySessionCookies(
        sessionResponse,
        NextResponse.json({ error: "Sign in required." }, { status: 401 }),
      );
    }

    return copySessionCookies(
      sessionResponse,
      NextResponse.redirect(redirectTo(request, STAFF_LOGIN_PATH)),
    );
  }

  if (!session.role) {
    const signedOutResponse = await signOut();
    if (isStaffConsentFormsApi(pathname)) {
      return copySessionCookies(
        signedOutResponse,
        NextResponse.json(
          {
            error: "Your account has no access. Contact the administrator.",
          },
          { status: 401 },
        ),
      );
    }

    return copySessionCookies(
      signedOutResponse,
      NextResponse.redirect(
        redirectTo(request, STAFF_LOGIN_PATH, "?notice=no-access"),
      ),
    );
  }

  if (isDoctorPath(pathname) && session.role !== "doctor") {
    return copySessionCookies(
      sessionResponse,
      NextResponse.redirect(redirectTo(request, staffHomePath(session.role))),
    );
  }

  if (isAdminPath(pathname) && session.role !== "admin") {
    return copySessionCookies(
      sessionResponse,
      NextResponse.redirect(redirectTo(request, staffHomePath(session.role))),
    );
  }

  if (isStaffConsentFormsApi(pathname) && session.role !== "doctor") {
    return copySessionCookies(
      sessionResponse,
      NextResponse.json({ error: "Access denied." }, { status: 403 }),
    );
  }

  return sessionResponse;
}

async function updateMockSession(request: NextRequest) {
  const cookieValue = request.cookies.get(MOCK_STAFF_COOKIE)?.value;
  const sessionResponse = NextResponse.next({ request });

  return gateStaffRequest(
    request,
    sessionResponse,
    {
      isSignedIn: Boolean(cookieValue),
      role: mockStaffRoleFromCookie(cookieValue),
    },
    () => {
      const signedOutResponse = NextResponse.next({ request });
      signedOutResponse.cookies.delete(MOCK_STAFF_COOKIE);
      return signedOutResponse;
    },
  );
}

export async function updateSession(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return updateMockSession(request);
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
          Object.entries(headers).forEach(([key, value]) =>
            supabaseResponse.headers.set(key, value),
          );
        },
      },
    },
  );

  // Do not run code between createServerClient and getClaims().
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  const isSignedIn = typeof userId === "string" && Boolean(userId);

  let role: StaffRole | null = null;
  if (isSignedIn) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", userId)
      .maybeSingle();
    role = isStaffRole(profile?.role) ? profile.role : null;
  }

  return gateStaffRequest(
    request,
    supabaseResponse,
    { isSignedIn, role },
    async () => {
      await supabase.auth.signOut();
      return supabaseResponse;
    },
  );
}
