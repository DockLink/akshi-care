import { sendDuePostOperativeSms } from "@/lib/sms";
import { isServiceRoleConfigured } from "@/lib/supabase/admin";
import { logApiEvent } from "@/lib/safe-log";

export async function POST(request: Request) {
  const secret = process.env.SMS_JOB_SECRET;
  const auth = request.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    logApiEvent("/api/internal/post-operative-sms", 401);
    return Response.json({ error: "Access denied." }, { status: 401 });
  }

  if (!isServiceRoleConfigured()) {
    logApiEvent("/api/internal/post-operative-sms", 500);
    return Response.json({ error: "SMS job is not configured." }, { status: 500 });
  }

  const result = await sendDuePostOperativeSms();
  logApiEvent("/api/internal/post-operative-sms", 200);
  return Response.json(result);
}
