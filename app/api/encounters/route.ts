import { parseEncounterBody, saveDoctorEncounter } from "@/lib/encounter-save";
import { logApiEvent } from "@/lib/safe-log";
import { requireStaffApiRole } from "@/lib/auth";

export async function POST(request: Request) {
  const access = await requireStaffApiRole("doctor");
  if (!access.ok) {
    logApiEvent("/api/encounters", access.response.status);
    return access.response;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    logApiEvent("/api/encounters", 400);
    return Response.json({ error: "Encounter request was invalid." }, { status: 400 });
  }

  const input = parseEncounterBody(body);
  if (!input) {
    logApiEvent("/api/encounters", 400);
    return Response.json({ error: "Enter the patient details." }, { status: 400 });
  }

  const result = await saveDoctorEncounter(input);
  if (!result.ok) {
    logApiEvent("/api/encounters", result.status);
    return Response.json({ error: result.error }, { status: result.status });
  }

  logApiEvent("/api/encounters", 201);
  return Response.json({ patientId: result.patient.id }, { status: 201 });
}
