import { lookupHospital, parseNicBody } from "@/lib/consent-api";
import { clientIp, rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { logApiEvent } from "@/lib/safe-log";

export async function POST(request: Request) {
  const limited = rateLimit(`consent-hospital:${clientIp(request)}`);
  if (!limited.ok) {
    logApiEvent("/api/consent/hospital", 429);
    return rateLimitResponse();
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    logApiEvent("/api/consent/hospital", 400);
    return Response.json({ error: "Hospital lookup was invalid." }, { status: 400 });
  }

  const nic = parseNicBody(body);
  if (!nic) {
    logApiEvent("/api/consent/hospital", 400);
    return Response.json({ hospital: null });
  }

  try {
    const result = await lookupHospital(nic);
    logApiEvent("/api/consent/hospital", 200);
    return Response.json({ hospital: result.hospital });
  } catch {
    logApiEvent("/api/consent/hospital", 500);
    return Response.json({ error: "Could not look up the hospital." }, { status: 500 });
  }
}
