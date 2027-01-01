import { parseConsentSubmitBody, submitConsent } from "@/lib/consent-api";
import { clientIp, rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { logApiEvent } from "@/lib/safe-log";

export async function POST(request: Request) {
  const limited = rateLimit(`consent-submit:${clientIp(request)}`, 10);
  if (!limited.ok) {
    logApiEvent("/api/consent", 429);
    return rateLimitResponse();
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    logApiEvent("/api/consent", 400);
    return Response.json({ error: "Consent request was invalid." }, { status: 400 });
  }

  const input = parseConsentSubmitBody(body);
  if (!input) {
    logApiEvent("/api/consent", 400);
    return Response.json({ error: "Complete the consent form before submitting." }, { status: 400 });
  }

  const result = await submitConsent(input);
  if (!result.ok) {
    logApiEvent("/api/consent", result.status, { formCode: input.formCode });
    return Response.json({ error: result.error }, { status: result.status });
  }

  logApiEvent("/api/consent", result.created ? 201 : 200, { formCode: input.formCode });
  return Response.json(
    { ok: true, hospital: result.hospital },
    { status: result.created ? 201 : 200 },
  );
}
