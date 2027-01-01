"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./portal.module.css";
import type { ConsentFormDetails } from "../../lib/consent-data";

type FieldErrors = {
  label: string;
  en: string;
  si: string;
  ta: string;
};

const emptyErrors: FieldErrors = { label: "", en: "", si: "", ta: "" };

function isUpdateFormResponse(
  value: unknown,
): value is { form: { code: string; label: string; isSample: boolean } } {
  return (
    typeof value === "object" &&
    value !== null &&
    "form" in value &&
    typeof value.form === "object" &&
    value.form !== null &&
    "code" in value.form &&
    typeof value.form.code === "string" &&
    "label" in value.form &&
    typeof value.form.label === "string" &&
    "isSample" in value.form &&
    typeof value.form.isSample === "boolean"
  );
}

function readFieldErrors(value: unknown): Partial<FieldErrors> {
  if (typeof value !== "object" || value === null || !("errors" in value)) {
    return {};
  }
  const errors = value.errors;
  if (typeof errors !== "object" || errors === null) return {};

  return {
    label: "label" in errors && typeof errors.label === "string" ? errors.label : "",
    en: "en" in errors && typeof errors.en === "string" ? errors.en : "",
    si: "si" in errors && typeof errors.si === "string" ? errors.si : "",
    ta: "ta" in errors && typeof errors.ta === "string" ? errors.ta : "",
  };
}

export default function EditConsentFormPage({
  details,
}: {
  details: ConsentFormDetails;
}) {
  const router = useRouter();
  const [label, setLabel] = useState(details.form.label);
  const [english, setEnglish] = useState(details.texts.en);
  const [sinhala, setSinhala] = useState(details.texts.si);
  const [tamil, setTamil] = useState(details.texts.ta);
  const [errors, setErrors] = useState<FieldErrors>(emptyErrors);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  async function saveForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setHasSubmitted(true);
    setFormError("");

    const nextErrors = {
      label: label.trim() ? "" : "Enter a form name.",
      en: english.trim() ? "" : "Enter the English consent text.",
      si: sinhala.trim() ? "" : "Enter the Sinhala consent text.",
      ta: tamil.trim() ? "" : "Enter the Tamil consent text.",
    };
    setErrors(nextErrors);
    if (nextErrors.label || nextErrors.en || nextErrors.si || nextErrors.ta) return;

    setSaving(true);
    try {
      const response = await fetch(
        `/api/consent-forms/${encodeURIComponent(details.form.code)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            label,
            texts: { en: english, si: sinhala, ta: tamil },
          }),
        },
      );
      const result: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const fieldErrors = readFieldErrors(result);
        setErrors({
          label: fieldErrors.label ?? "",
          en: fieldErrors.en ?? "",
          si: fieldErrors.si ?? "",
          ta: fieldErrors.ta ?? "",
        });
        setFormError(
          typeof result === "object" &&
            result !== null &&
            "error" in result &&
            typeof result.error === "string"
            ? result.error
            : "Unable to save the consent form. Please try again.",
        );
        return;
      }

      if (!isUpdateFormResponse(result)) {
        setFormError("Unable to save the consent form. Please try again.");
        return;
      }

      router.push(`/doctor/qr-codes?form=${encodeURIComponent(result.form.code)}`);
      router.refresh();
    } catch (saveError) {
      console.error("Unable to save the consent form.", saveError);
      setFormError("Unable to save the consent form. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={styles.page}>
      <div className={styles.pageHeading}>
        <div>
          <h1>Edit consent form</h1>
          <p>Update the form name and the approved consent text in each language.</p>
        </div>
      </div>

      <form noValidate onSubmit={saveForm}>
        {formError && (
          <div className={styles.errorBanner} role="alert">
            <span aria-hidden="true">ⓘ</span>
            <span>{formError}</span>
          </div>
        )}
        {hasSubmitted && !formError && (errors.label || errors.en || errors.si || errors.ta) && (
          <div className={styles.errorBanner} role="alert">
            <span aria-hidden="true">ⓘ</span>
            <span>Check the highlighted fields before saving.</span>
          </div>
        )}

        <section className={`${styles.formPanel} ${styles.card} ${styles.consentFormPanel}`}>
          <h2>Form details</h2>
          <p className={styles.consentFormMeta}>Form code: {details.form.code}</p>
          <p>
            Patients will see this text exactly as entered. Markdown headings, bold
            text, and bullets are supported, the same way as the cataract form.
          </p>
          <label className={styles.field}>
            <span id="consent-form-name-label">Form name</span>
            <input
              autoComplete="off"
              autoFocus
              aria-labelledby="consent-form-name-label"
              aria-invalid={Boolean(errors.label)}
              aria-describedby={errors.label ? "consent-form-name-error" : undefined}
              id="consent-form-name"
              maxLength={120}
              onChange={(event) => {
                setLabel(event.target.value);
                setErrors((current) => ({ ...current, label: "" }));
              }}
              placeholder="Enter the form name"
              value={label}
            />
            {errors.label && (
              <span className={styles.error} id="consent-form-name-error">
                {errors.label}
              </span>
            )}
          </label>
          <label className={styles.field}>
            <span id="consent-form-en-label">English consent text</span>
            <textarea
              aria-labelledby="consent-form-en-label"
              aria-invalid={Boolean(errors.en)}
              aria-describedby={errors.en ? "consent-form-en-error" : undefined}
              className={styles.consentTextArea}
              id="consent-form-en"
              onChange={(event) => {
                setEnglish(event.target.value);
                setErrors((current) => ({ ...current, en: "" }));
              }}
              placeholder="Paste the English consent text"
              rows={12}
              value={english}
            />
            {errors.en && (
              <span className={styles.error} id="consent-form-en-error">
                {errors.en}
              </span>
            )}
          </label>
          <label className={styles.field}>
            <span id="consent-form-si-label">Sinhala consent text</span>
            <textarea
              aria-labelledby="consent-form-si-label"
              aria-invalid={Boolean(errors.si)}
              aria-describedby={errors.si ? "consent-form-si-error" : undefined}
              className={styles.consentTextArea}
              id="consent-form-si"
              lang="si"
              onChange={(event) => {
                setSinhala(event.target.value);
                setErrors((current) => ({ ...current, si: "" }));
              }}
              placeholder="Paste the Sinhala consent text"
              rows={12}
              value={sinhala}
            />
            {errors.si && (
              <span className={styles.error} id="consent-form-si-error">
                {errors.si}
              </span>
            )}
          </label>
          <label className={styles.field}>
            <span id="consent-form-ta-label">Tamil consent text</span>
            <textarea
              aria-labelledby="consent-form-ta-label"
              aria-invalid={Boolean(errors.ta)}
              aria-describedby={errors.ta ? "consent-form-ta-error" : undefined}
              className={styles.consentTextArea}
              id="consent-form-ta"
              lang="ta"
              onChange={(event) => {
                setTamil(event.target.value);
                setErrors((current) => ({ ...current, ta: "" }));
              }}
              placeholder="Paste the Tamil consent text"
              rows={12}
              value={tamil}
            />
            {errors.ta && (
              <span className={styles.error} id="consent-form-ta-error">
                {errors.ta}
              </span>
            )}
          </label>
        </section>

        <div className={styles.formActions}>
          <button
            className={`${styles.button} ${styles.secondary}`}
            onClick={() =>
              router.push(
                `/doctor/qr-codes/${encodeURIComponent(details.form.code)}`,
              )
            }
            type="button"
          >
            Cancel
          </button>
          <button
            className={`${styles.button} ${styles.primary}`}
            disabled={saving}
            type="submit"
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </section>
  );
}
