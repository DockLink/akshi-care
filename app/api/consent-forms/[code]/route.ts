import { requireStaffApiRole } from "@/lib/auth";
import {
  getConsentFormDetails,
  updateConsentForm,
  type ConsentFormTexts,
} from "@/lib/consent-data";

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

function isUpdateConsentFormBody(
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

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  const access = await requireStaffApiRole("doctor");
  if (!access.ok) return access.response;

  const { code } = await params;
  const details = await getConsentFormDetails(code);
  if (!details) {
    return Response.json({ error: "Form not found." }, { status: 404 });
  }

  return Response.json(details);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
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

  if (!isUpdateConsentFormBody(body)) {
    return Response.json(
      {
        error: "Enter a form name and the English, Sinhala, and Tamil consent text.",
      },
      { status: 400 },
    );
  }

  const { code } = await params;
  const result = await updateConsentForm(code, {
    label: body.label,
    texts: body.texts,
  });

  if (result.status === "notFound") {
    return Response.json({ error: "Form not found." }, { status: 404 });
  }
  if (result.status === "readOnly") {
    return Response.json(
      { error: "Sample forms cannot be edited." },
      { status: 403 },
    );
  }
  if (result.status === "invalid") {
    return Response.json(
      {
        error: "Check the highlighted fields before saving.",
        errors: result.errors,
      },
      { status: 400 },
    );
  }

  return Response.json({ form: result.form });
}
