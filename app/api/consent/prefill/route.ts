import { lookupPrefill, parseNicBody } from "@/lib/consent-api";
import { clientIp, rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { logApiEvent } from "@/lib/safe-log";

export async function POST(request: Request) {
  const limited = rateLimit(`consent-prefill:${clientIp(request)}`);
  if (!limited.ok) {
    logApiEvent("/api/consent/prefill", 429);
    return rateLimitResponse();
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    logApiEvent("/api/consent/prefill", 400);
    return Response.json(
      { name: null, phone: null, hospital: null },
      { status: 400 },
    );
  }

  const nic = parseNicBody(body);
  if (!nic) {
    logApiEvent("/api/consent/prefill", 200);
    return Response.json({ name: null, phone: null, hospital: null });
  }

  try {
    const result = await lookupPrefill(nic);
    logApiEvent("/api/consent/prefill", 200);
    return Response.json(result);
  } catch {
    logApiEvent("/api/consent/prefill", 500);
    return Response.json(
      { error: "Could not load the consent details." },
      { status: 500 },
    );
  }
}
