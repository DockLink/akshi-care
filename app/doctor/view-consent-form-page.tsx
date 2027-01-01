import Link from "next/link";
import styles from "./portal.module.css";
import type { ConsentFormDetails } from "../../lib/consent-data";

const languages = [
  { key: "en", label: "English consent text" },
  { key: "si", label: "Sinhala consent text" },
  { key: "ta", label: "Tamil consent text" },
] as const;

export default function ViewConsentFormPage({
  details,
}: {
  details: ConsentFormDetails;
}) {
  const { form, texts } = details;

  return (
    <section className={styles.page}>
      <div className={styles.pageHeading}>
        <div>
          <h1>{form.label}</h1>
          <p>Review the consent form patients see after scanning the QR code.</p>
        </div>
      </div>

      <section className={`${styles.formPanel} ${styles.card} ${styles.consentFormPanel}`}>
        <h2>Form details</h2>
        <p className={styles.consentFormMeta}>Form code: {form.code}</p>
        {form.isSample && (
          <p className={styles.consentFormMeta}>
            Sample form, not for patient use. This form cannot be edited.
          </p>
        )}
        {languages.map((language) => (
          <label className={styles.field} key={language.key}>
            <span>{language.label}</span>
            <pre
              className={styles.consentFormViewText}
              lang={language.key}
            >
              {texts[language.key].trim()
                ? texts[language.key]
                : "Approved text not available"}
            </pre>
          </label>
        ))}
      </section>

      <div className={styles.formActions}>
        <Link
          className={`${styles.button} ${styles.secondary}`}
          href={`/doctor/qr-codes?form=${encodeURIComponent(form.code)}`}
        >
          Back to QR codes
        </Link>
        {!form.isSample && (
          <Link
            className={`${styles.button} ${styles.primary}`}
            href={`/doctor/qr-codes/${encodeURIComponent(form.code)}/edit`}
          >
            Edit consent form
          </Link>
        )}
      </div>
    </section>
  );
}
