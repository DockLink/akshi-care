"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import styles from "./portal.module.css";

type ConsentForm = {
  code: string;
  label: string;
  isSample: boolean;
};

function isConsentFormsResponse(value: unknown): value is { forms: ConsentForm[] } {
  return (
    typeof value === "object" &&
    value !== null &&
    "forms" in value &&
    Array.isArray(value.forms) &&
    value.forms.every(
      (form) =>
        typeof form === "object" &&
        form !== null &&
        "code" in form &&
        typeof form.code === "string" &&
        "label" in form &&
        typeof form.label === "string" &&
        "isSample" in form &&
        typeof form.isSample === "boolean",
    )
  );
}

export default function QrCodesPage({
  initialFormCode,
  onAdd,
  onBack,
  onView,
  onEdit,
}: {
  initialFormCode: string | null;
  onAdd: () => void;
  onBack: () => void;
  onView: (code: string) => void;
  onEdit: (code: string) => void;
}) {
  const [forms, setForms] = useState<ConsentForm[]>([]);
  const [selectedCode, setSelectedCode] = useState<string | null>(initialFormCode);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [origin] = useState(() =>
    typeof window === "undefined" ? "" : window.location.origin,
  );

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadForms() {
      try {
        const response = await fetch("/api/consent-forms", {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(`Consent form request failed with status ${response.status}.`);
        }

        const result: unknown = await response.json();
        if (!isConsentFormsResponse(result)) {
          throw new Error("Consent form response was invalid.");
        }
        if (active) {
          setForms(result.forms);
          setError("");
        }
      } catch (loadError) {
        if (loadError instanceof Error && loadError.name === "AbortError") return;
        console.error("Unable to load consent forms.", loadError);
        if (active) setError("Unable to load consent forms. Please try again.");
      }
    }

    void loadForms();
    return () => {
      active = false;
      controller.abort();
    };
  }, [retryCount]);

  const selectedForm =
    forms.find((form) => form.code === selectedCode) ?? forms[0] ?? null;
  const consentUrl =
    selectedForm && origin
      ? `${origin}/consent/${encodeURIComponent(selectedForm.code)}`
      : "";

  return (
    <section className={styles.qrCodesPage}>
      <div className={styles.pageHeading}>
        <div>
          <h1>QR codes</h1>
          <p>Choose a consent form to display its patient QR code.</p>
        </div>
      </div>
      <div className={styles.qrCodesActions}>
        <button
          className={`${styles.button} ${styles.secondary}`}
          type="button"
          onClick={onBack}
        >
          Back to patient list
        </button>
        <button
          className={`${styles.button} ${styles.primary}`}
          type="button"
          onClick={onAdd}
        >
          Add consent form
        </button>
      </div>

      {error && (
        <div className={styles.qrError} role="alert">
          <p>{error}</p>
          <button
            className={`${styles.button} ${styles.secondary}`}
            type="button"
            onClick={() => setRetryCount((count) => count + 1)}
          >
            Try again
          </button>
        </div>
      )}

      {!error && forms.length === 0 && (
        <p className={styles.qrEmpty}>Loading consent forms...</p>
      )}

      {forms.length > 0 && (
        <div className={styles.qrCodesLayout}>
          <div className={`${styles.qrFormList} ${styles.card}`}>
            <h2>Consent forms</h2>
            <div className={styles.qrFormOptions}>
              {forms.map((form) => (
                <button
                  aria-pressed={selectedForm?.code === form.code}
                  className={`${styles.qrFormButton} ${
                    selectedForm?.code === form.code ? styles.qrFormSelected : ""
                  }`}
                  key={form.code}
                  onClick={() => setSelectedCode(form.code)}
                  type="button"
                >
                  <span>{form.label}</span>
                  <small className={styles.qrFormCode}>{form.code}</small>
                </button>
              ))}
            </div>
          </div>

          {selectedForm && (
            <section className={`${styles.qrPreview} ${styles.card}`}>
              <h2>{selectedForm.label}</h2>
              <p className={styles.qrSelectedCode}>
                Form code: {selectedForm.code}
              </p>
              {consentUrl && (
                <>
                  <div className={styles.qrImageFrame}>
                    <QRCodeSVG
                      value={consentUrl}
                      size={280}
                      level="M"
                      marginSize={4}
                      title={`QR code for ${selectedForm.label}`}
                    />
                  </div>
                  <p className={styles.qrLink}>{consentUrl}</p>
                  <p className={styles.qrInstructions}>
                    Scan this code to open the consent form.
                  </p>
                </>
              )}
              <div className={styles.qrPreviewActions}>
                <button
                  className={`${styles.button} ${styles.secondary}`}
                  type="button"
                  onClick={() => onView(selectedForm.code)}
                >
                  View consent form
                </button>
                {!selectedForm.isSample && (
                  <button
                    className={`${styles.button} ${styles.primary}`}
                    type="button"
                    onClick={() => onEdit(selectedForm.code)}
                  >
                    Edit consent form
                  </button>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </section>
  );
}
