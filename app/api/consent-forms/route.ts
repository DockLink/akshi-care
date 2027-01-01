import { requireStaffApiRole } from "@/lib/auth";
import {
  createConsentForm,
  listConsentForms,
  type ConsentFormTexts,
} from "../../../lib/consent-data";

function isConsentFormTexts(value: unknown): value is ConsentFormTexts {
  return (
    typeof value === "object" &&
    value !== null &&
    "en" in value &&
    typeof value.en === "string" &&
    "si" in value &&
    typeof value.si === "string" &&
    "ta" in value &&
    typeof value.ta === "string"
  );
}

function isCreateConsentFormBody(
  value: unknown,
): value is { label: string; texts: ConsentFormTexts } {
  return (
    typeof value === "object" &&
    value !== null &&
    "label" in value &&
    typeof value.label === "string" &&
    "texts" in value &&
    isConsentFormTexts(value.texts)
  );
}

export async function GET() {
  const access = await requireStaffApiRole("doctor");
  if (!access.ok) return access.response;

  return Response.json({ forms: await listConsentForms() });
}

export async function POST(request: Request) {
  const access = await requireStaffApiRole("doctor");
  if (!access.ok) return access.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Consent form request was invalid." },
      { status: 400 },
    );
  }

  if (!isCreateConsentFormBody(body)) {
    return Response.json(
      {
        error: "Enter a form name and the English, Sinhala, and Tamil consent text.",
      },
      { status: 400 },
    );
  }

  const result = await createConsentForm({
    label: body.label,
    texts: body.texts,
  });

  if (result.status === "invalid") {
    return Response.json(
      {
        error: "Check the highlighted fields before saving.",
        errors: result.errors,
      },
      { status: 400 },
    );
  }

  return Response.json({ form: result.form }, { status: 201 });
}
