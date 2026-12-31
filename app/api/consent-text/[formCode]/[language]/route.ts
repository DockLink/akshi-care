import { getConsentText } from "../../../../../lib/consent-data";

export async function GET(
  _request: Request,
  {
    params,
  }: { params: Promise<{ formCode: string; language: string }> },
) {
  const { formCode, language } = await params;
  const result = await getConsentText(formCode, language);

  if (result.status === "formNotFound") {
    return Response.json({ error: "Form not found" }, { status: 404 });
  }
  if (result.status === "unsupportedLanguage") {
    return Response.json(
      { error: "Unsupported consent language." },
      { status: 400 },
    );
  }
  if (result.status === "unavailable") {
    return Response.json(
      { error: "Approved text not available" },
      { status: 404 },
    );
  }

  return Response.json({ text: result.text, canSubmit: result.canSubmit });
}
