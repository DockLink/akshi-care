import { getConsentForm, getConsentText } from "@/lib/consent-data";
import { isTenDigitPhone, isValidPatientNic, normalizeNic } from "@/lib/nic";
import { sendPatientSms } from "@/lib/sms";
import { createServiceClient, isServiceRoleConfigured } from "@/lib/supabase/admin";

export type ConsentSubmitInput = {
  nic: string;
  formCode: string;
  language: string;
  name: string;
  phone: string;
  address: string;
  guardianName: string;
  guardianPhone: string;
  guardianNic: string;
  agreed: boolean;
};

function asString(value: unknown) {
  return typeof value === "string" ? value : "";
}

export function parseNicBody(value: unknown) {
  if (typeof value !== "object" || value === null) return null;
  const nic = asString((value as Record<string, unknown>).nic);
  return nic ? nic : null;
}

export function parseConsentSubmitBody(value: unknown): ConsentSubmitInput | null {
  if (typeof value !== "object" || value === null) return null;
  const body = value as Record<string, unknown>;
  if (typeof body.agreed !== "boolean") return null;

  return {
    nic: asString(body.nic),
    formCode: asString(body.formCode),
    language: asString(body.language),
    name: asString(body.name),
    phone: asString(body.phone),
    address: asString(body.address),
    guardianName: asString(body.guardianName),
    guardianPhone: asString(body.guardianPhone),
    guardianNic: asString(body.guardianNic),
    agreed: body.agreed,
  };
}

export async function lookupHospital(nicInput: string) {
  const nic = normalizeNic(nicInput);
  if (!isValidPatientNic(nic) || !isServiceRoleConfigured()) {
    return { hospital: null as string | null };
  }

  const supabase = createServiceClient();
  const { data, error } = await supabase.rpc("lookup_consent_hospital", {
    p_nic: nic,
  });

  if (error) {
    throw new Error("Could not look up the hospital.");
  }

  return { hospital: typeof data === "string" && data.trim() ? data : null };
}

export async function lookupPrefill(nicInput: string) {
  const empty = { name: null, phone: null, hospital: null };
  const nic = normalizeNic(nicInput);
  if (!isValidPatientNic(nic) || !isServiceRoleConfigured()) {
    return empty;
  }

  const supabase = createServiceClient();
  const { data, error } = await supabase.rpc("lookup_consent_prefill", {
    p_nic: nic,
  });

  if (error || typeof data !== "object" || data === null) {
    throw new Error("Could not load the consent details.");
  }

  const row = data as { name?: unknown; phone?: unknown; hospital?: unknown };
  return {
    name: typeof row.name === "string" && row.name.trim() ? row.name : null,
    phone: typeof row.phone === "string" && row.phone.trim() ? row.phone : null,
    hospital:
      typeof row.hospital === "string" && row.hospital.trim() ? row.hospital : null,
  };
}

async function ensureConsentFormRow(formCode: string, label: string, isSample: boolean) {
  const supabase = createServiceClient();
  await supabase.from("consent_forms").upsert(
    { code: formCode, label, is_sample: isSample },
    { onConflict: "code" },
  );
}

export async function submitConsent(input: ConsentSubmitInput) {
  const nic = normalizeNic(input.nic);
  const guardianNic = normalizeNic(input.guardianNic);

  if (!isValidPatientNic(nic)) {
    return { ok: false as const, status: 400, error: "Enter a valid NIC number." };
  }
  if (!input.name.trim()) {
    return { ok: false as const, status: 400, error: "Enter the patient name." };
  }
  if (!isTenDigitPhone(input.phone)) {
    return { ok: false as const, status: 400, error: "Enter a 10-digit contact number." };
  }
  if (!input.address.trim()) {
    return { ok: false as const, status: 400, error: "Enter the home address." };
  }
  if (!input.guardianName.trim()) {
    return { ok: false as const, status: 400, error: "Enter the guardian name." };
  }
  if (!isTenDigitPhone(input.guardianPhone)) {
    return {
      ok: false as const,
      status: 400,
      error: "Enter a 10-digit guardian contact number.",
    };
  }
  if (!isValidPatientNic(guardianNic)) {
    return { ok: false as const, status: 400, error: "Enter a valid guardian NIC number." };
  }
  if (!input.agreed) {
    return {
      ok: false as const,
      status: 400,
      error: "Confirm the consent agreement before submitting.",
    };
  }
  if (!["en", "si", "ta"].includes(input.language)) {
    return { ok: false as const, status: 400, error: "Unsupported consent language." };
  }

  const form = await getConsentForm(input.formCode);
  if (!form || form.isSample) {
    return { ok: false as const, status: 400, error: "This consent form cannot be submitted." };
  }

  const text = await getConsentText(form.code, input.language);
  if (text.status !== "available" || !text.canSubmit) {
    return { ok: false as const, status: 400, error: "Approved text not available." };
  }

  if (!isServiceRoleConfigured()) {
    return { ok: false as const, status: 500, error: "Consent cannot be saved right now." };
  }

  await ensureConsentFormRow(form.code, form.label, form.isSample);

  const supabase = createServiceClient();
  const { data, error } = await supabase.rpc("submit_consent", {
    p_nic: nic,
    p_form_code: form.code,
    p_language: input.language,
    p_patient_name: input.name.trim(),
    p_patient_phone: input.phone.replace(/\D/g, ""),
    p_address: input.address.trim(),
    p_guardian_name: input.guardianName.trim(),
    p_guardian_phone: input.guardianPhone.replace(/\D/g, ""),
    p_guardian_nic: guardianNic,
    p_agreed: true,
  });

  if (error || typeof data !== "object" || data === null) {
    return { ok: false as const, status: 400, error: "Could not save the consent form." };
  }

  const result = data as {
    submission_id?: string;
    patient_id?: string;
    created?: boolean;
    hospital?: string | null;
  };

  if (!result.patient_id) {
    return { ok: false as const, status: 500, error: "Could not save the consent form." };
  }

  if (result.created) {
    const { data: patient } = await supabase
      .from("patients")
      .select("phone")
      .eq("id", result.patient_id)
      .maybeSingle();

    await sendPatientSms({
      patientId: result.patient_id,
      doctorPhone: patient?.phone ?? "",
      consentPhone: input.phone,
      kind: "consent_received",
    });
  }

  return {
    ok: true as const,
    created: Boolean(result.created),
    hospital: typeof result.hospital === "string" ? result.hospital : null,
  };
}
