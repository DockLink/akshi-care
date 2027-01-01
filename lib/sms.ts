import { createServiceClient } from "@/lib/supabase/admin";
import { digitsOnlyPhone } from "@/lib/nic";

export type SmsKind = "consent_received" | "pre_surgery" | "post_operative";

const SMS_TEXT: Record<SmsKind, string> = {
  consent_received: "AKSHI CARE: Your form has been received.",
  pre_surgery: "AKSHI CARE: Your surgery is scheduled. Please follow the instructions given by the clinic.",
  post_operative: "AKSHI CARE: Please follow the after-care instructions given by the clinic.",
};

function textLkConfigured() {
  return Boolean(
    process.env.TEXT_LK_API_TOKEN && process.env.TEXT_LK_SENDER_ID,
  );
}

function recipientNumber(phone: string) {
  const digits = digitsOnlyPhone(phone);
  if (digits.startsWith("94") && digits.length >= 11) return digits;
  if (digits.startsWith("0") && digits.length === 10) return `94${digits.slice(1)}`;
  if (digits.length === 9) return `94${digits}`;
  return digits;
}

async function sendWithTextLk(phone: string, message: string) {
  const response = await fetch("https://app.text.lk/api/v3/sms/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.TEXT_LK_API_TOKEN}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      recipient: recipientNumber(phone),
      sender_id: process.env.TEXT_LK_SENDER_ID,
      type: "plain",
      message,
    }),
  });

  if (!response.ok) return false;

  const payload = (await response.json().catch(() => null)) as
    | { status?: string }
    | null;
  return payload?.status === "success";
}

export function smsPhoneForPatient(doctorPhone: string, consentPhone: string) {
  const doctor = doctorPhone.trim();
  if (doctor) return doctor;
  return consentPhone.trim();
}

export async function sendPatientSms(input: {
  patientId: string;
  doctorPhone: string;
  consentPhone: string;
  kind: SmsKind;
}) {
  const phone = smsPhoneForPatient(input.doctorPhone, input.consentPhone);
  const provider = textLkConfigured() ? "text.lk" : "mock";
  let status: "sent" | "failed" = "failed";

  try {
    if (!phone) {
      status = "failed";
    } else if (provider === "mock") {
      status = "sent";
    } else {
      status = (await sendWithTextLk(phone, SMS_TEXT[input.kind]))
        ? "sent"
        : "failed";
    }
  } catch {
    status = "failed";
  }

  try {
    const supabase = createServiceClient();
    await supabase.from("sms_log").insert({
      patient_id: input.patientId,
      kind: input.kind,
      phone: phone || "unavailable",
      status,
      provider,
    });
  } catch {
    // Logging must not undo the clinical write.
  }

  return { status, phoneUsed: Boolean(phone) };
}

export async function sendDuePostOperativeSms() {
  const supabase = createServiceClient();
  const today = new Date().toISOString().slice(0, 10);

  const { data: approvals, error } = await supabase
    .from("approvals")
    .select("patient_id, surgery_date")
    .eq("surgery_date", today);

  if (error || !approvals) return { sent: 0, failed: 0 };

  let sent = 0;
  let failed = 0;

  for (const approval of approvals) {
    const { data: existing } = await supabase
      .from("sms_log")
      .select("id")
      .eq("patient_id", approval.patient_id)
      .eq("kind", "post_operative")
      .eq("status", "sent")
      .maybeSingle();

    if (existing) continue;

    const { data: patient } = await supabase
      .from("patients")
      .select("id, phone, consent_submissions ( patient_phone )")
      .eq("id", approval.patient_id)
      .maybeSingle();

    if (!patient) continue;

    const submissions = patient.consent_submissions as
      | { patient_phone: string }[]
      | { patient_phone: string }
      | null;
    const consentPhone = Array.isArray(submissions)
      ? submissions[0]?.patient_phone ?? ""
      : submissions?.patient_phone ?? "";

    const result = await sendPatientSms({
      patientId: patient.id,
      doctorPhone: patient.phone ?? "",
      consentPhone,
      kind: "post_operative",
    });

    if (result.status === "sent") sent += 1;
    else failed += 1;
  }

  return { sent, failed };
}
