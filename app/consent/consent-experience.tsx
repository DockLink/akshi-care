"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import AgreementText from "./agreement-text";
import en, { type MessageKey } from "./messages/en";
import si from "./messages/si";
import ta from "./messages/ta";
import styles from "./consent.module.css";
import { digitsOnlyPhone, isValidPatientNic, normalizeNic } from "../../lib/nic";

type Language = "en" | "si" | "ta";
type Translation = { [Key in MessageKey]: string };
type Screen =
  | "language"
  | "me"
  | "guardian"
  | "consent"
  | "done";
type PatientField = "nic" | "fullName" | "phone" | "address";
type GuardianField = "fullName" | "phone" | "nic";
type FieldErrors = Partial<Record<PatientField | GuardianField, string>>;

const translations: Record<Language, Translation> = { en, si, ta };

type IconName =
  | "user"
  | "group"
  | "hospital"
  | "agreement"
  | "arrowRight"
  | "arrowLeft"
  | "eye"
  | "calendar"
  | "pill"
  | "warning"
  | "clock"
  | "check"
  | "wifi"
  | "message"
  | "lock"
  | "alert";

const iconPaths: Record<IconName, React.ReactNode> = {
  user: (
    <>
      <circle cx="12" cy="8" r="3.25" />
      <path d="M5.5 20v-1.6a6.5 6.5 0 0 1 13 0V20" />
    </>
  ),
  group: (
    <>
      <circle cx="9" cy="8" r="2.75" />
      <path d="M3.5 19v-1.2a5.5 5.5 0 0 1 11 0V19M16 5.7a2.8 2.8 0 0 1 0 5.4M17 14a5.2 5.2 0 0 1 3.5 4.9V19" />
    </>
  ),
  hospital: (
    <>
      <path d="M5 21V4h14v17M3 21h18M12 7v6M9 10h6M9 21v-4h6v4" />
    </>
  ),
  agreement: (
    <>
      <rect x="5" y="4.5" width="14" height="17" rx="2" />
      <path d="M9 4.5v-2h6v2M8.5 13l2.2 2.2 4.8-5" />
    </>
  ),
  arrowRight: <path d="M4 12h15m-6-6 6 6-6 6" />,
  arrowLeft: <path d="M20 12H5m6 6-6-6 6-6" />,
  eye: (
    <>
      <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5" width="16" height="16" rx="2" />
      <path d="M8 3v4m8-4v4M4 9h16m-11 5 2 2 4-4" />
    </>
  ),
  pill: (
    <>
      <path d="M8 4.5a5 5 0 0 1 7.1 0l4.4 4.4a5 5 0 0 1-7.1 7.1L8 11.6a5 5 0 0 1 0-7.1Z" />
      <path d="m9 13 7-7" />
    </>
  ),
  warning: (
    <>
      <path d="m12 3 10 18H2L12 3Z" />
      <path d="M12 9v5m0 3h.01" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  check: <path d="m5 12 4.5 4.5L19 7" />,
  wifi: (
    <>
      <path d="M2.5 8.5a14 14 0 0 1 19 0M5.5 12a9.5 9.5 0 0 1 13 0M8.5 15.5a5 5 0 0 1 7 0M12 19h.01" />
      <path d="m4 4 16 16" />
    </>
  ),
  message: (
    <>
      <path d="M4 4h16v13H8l-4 3V4Z" />
      <path d="M8 9h8m-8 4h5" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10" width="14" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3" />
    </>
  ),
  alert: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v5m0 3h.01" />
    </>
  ),
};

function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
    >
      {iconPaths[name]}
    </svg>
  );
}

function BrandHeader({ logoAlt, title }: { logoAlt: string; title: string }) {
  return (
    <header className={styles.brandHeader}>
      <Image
        src="/logo.jpeg"
        alt={logoAlt}
        width={64}
        height={50}
        priority
        className={styles.headerLogo}
      />
      <span>{title}</span>
    </header>
  );
}

export default function ConsentExperience({
  formCode,
  isSample,
}: {
  formCode: string;
  isSample: boolean;
}) {
  const [language, setLanguage] = useState<Language | null>(null);
  const [screen, setScreen] = useState<Screen>("language");
  const [isOffline, setIsOffline] = useState(false);
  const [agreementChecked, setAgreementChecked] = useState(false);
  const [agreementTextAvailable, setAgreementTextAvailable] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [patient, setPatient] = useState({
    nic: "",
    fullName: "",
    phone: "",
    address: "",
  });
  const [guardian, setGuardian] = useState({
    fullName: "",
    phone: "",
    nic: "",
  });
  const [hospital, setHospital] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const updateConnection = () => setIsOffline(!navigator.onLine);
    updateConnection();
    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);
    return () => {
      window.removeEventListener("online", updateConnection);
      window.removeEventListener("offline", updateConnection);
    };
  }, []);

  useEffect(() => {
    const nic = normalizeNic(patient.nic);
    if (!isValidPatientNic(nic)) {
      return;
    }

    let cancelled = false;
    void fetch("/api/consent/hospital", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nic }),
    })
      .then(async (response) => {
        if (!response.ok) return { hospital: null };
        return (await response.json()) as { hospital: string | null };
      })
      .then((result) => {
        if (!cancelled) setHospital(result.hospital ?? "");
      })
      .catch(() => {
        if (!cancelled) setHospital("");
      });

    return () => {
      cancelled = true;
    };
  }, [patient.nic]);

  const t = translations[language ?? "en"];
  const nicReady = isValidPatientNic(patient.nic);
  const displayedHospital = nicReady ? hospital : "";
  const hospitalLabel =
    displayedHospital === "Durdans Hospital"
      ? t.hospitalDurdans
      : displayedHospital === "Golden Key"
        ? t.hospitalGoldenKey
        : displayedHospital === "Nine Wells"
          ? t.hospitalNineWells
          : displayedHospital === "Asiri Kandy"
            ? t.hospitalAsiriKandy
            : displayedHospital === "Venus Hospital Avissawella"
              ? t.hospitalVenus
              : displayedHospital;

  function updatePatient(field: PatientField, value: string) {
    setPatient((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function updateGuardian(field: GuardianField, value: string) {
    setGuardian((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function validatePatient() {
    const nextErrors: FieldErrors = {};
    if (!patient.nic.trim()) nextErrors.nic = t.requiredError;
    else if (!isValidPatientNic(patient.nic)) nextErrors.nic = t.nicError;
    if (!patient.fullName.trim()) nextErrors.fullName = t.requiredError;
    if (!/^\d{10}$/.test(digitsOnlyPhone(patient.phone))) nextErrors.phone = t.phoneError;
    if (!patient.address.trim()) nextErrors.address = t.requiredError;
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  function validateGuardian() {
    const nextErrors: FieldErrors = {};
    if (!guardian.fullName.trim()) nextErrors.fullName = t.requiredError;
    if (!/^\d{10}$/.test(guardian.phone)) nextErrors.phone = t.phoneError;
    if (!guardian.nic.trim()) nextErrors.nic = t.requiredError;
    else if (!isValidPatientNic(guardian.nic)) nextErrors.nic = t.nicError;
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  function previous() {
    if (screen === "me") setScreen("language");
    else if (screen === "guardian") setScreen("me");
    else if (screen === "consent") {
      setAgreementChecked(false);
      setAgreementTextAvailable(false);
      setScreen("guardian");
    }
  }

  async function next() {
    setErrors({});
    setSubmitError("");
    if (screen === "language" && language) setScreen("me");
    else if (screen === "me" && validatePatient()) setScreen("guardian");
    else if (screen === "guardian" && validateGuardian()) {
      setScreen("consent");
    } else if (
      screen === "consent" &&
      agreementChecked &&
      agreementTextAvailable &&
      !isSample &&
      language
    ) {
      setIsSubmitting(true);
      try {
        const response = await fetch("/api/consent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nic: patient.nic,
            formCode,
            language,
            name: patient.fullName,
            phone: digitsOnlyPhone(patient.phone),
            address: patient.address,
            guardianName: guardian.fullName,
            guardianPhone: digitsOnlyPhone(guardian.phone),
            guardianNic: guardian.nic,
            agreed: agreementChecked,
          }),
        });
        const payload = (await response.json().catch(() => null)) as
          | { error?: string; hospital?: string | null }
          | null;
        if (!response.ok) {
          setSubmitError(payload?.error || t.tryAgain);
          return;
        }
        if (payload?.hospital) {
          setHospital(payload.hospital);
        }
        setScreen("done");
      } catch {
        setSubmitError(t.tryAgain);
      } finally {
        setIsSubmitting(false);
      }
    }
  }

  const progressIndex = screen === "me" ? 0 : screen === "guardian" ? 1 : 2;

  function renderField({
    id,
    label,
    value,
    placeholder,
    error,
    onChange,
    inputMode,
    type = "text",
    maxLength,
  }: {
    id: string;
    label: string;
    value: string;
    placeholder: string;
    error?: string;
    onChange: (value: string) => void;
    inputMode?: "numeric" | "text";
    type?: "text" | "tel";
    maxLength?: number;
  }) {
    return (
      <div className={styles.field}>
        <label htmlFor={id}>{label}</label>
        <input
          id={id}
          name={id}
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
          inputMode={inputMode}
          type={type}
          maxLength={maxLength}
          required
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={error ? styles.invalidInput : undefined}
        />
        {error && (
          <p className={styles.fieldError} id={`${id}-error`}>
            <Icon name="alert" />
            <span>{error}</span>
          </p>
        )}
      </div>
    );
  }

  const showProgress = screen !== "language";
  const stepLabels: { label: MessageKey; icon: IconName }[] = [
    { label: "me", icon: "user" },
    { label: "guardian", icon: "group" },
    { label: "agree", icon: "agreement" },
  ];

  return (
    <div className={styles.app}>
      <div
        className={`${styles.shell} ${screen === "done" ? styles.shellDone : ""}`}
        lang={language ?? "en"}
      >
        {screen === "language" ? (
          <div className={styles.languageBrand}>
            <Image
              src="/logo.jpeg"
              alt={t.logoAlt}
              width={176}
              height={138}
              priority
              className={styles.languageLogo}
            />
          </div>
        ) : (
          <BrandHeader logoAlt={t.logoAlt} title={t.surgeryConsent} />
        )}

        {showProgress && (
          <section className={styles.progress} aria-label={t.progressLabel}>
            <strong>
              {t.step} {progressIndex + 1} {t.of} 3
            </strong>
            <div className={styles.progressSteps}>
              {stepLabels.map((item, index) => (
                <div className={styles.progressItem} key={item.label}>
                  <div className={styles.progressNode}>
                    <span
                      className={`${styles.progressIcon} ${
                        index === progressIndex ? styles.activeProgress : ""
                      }`}
                    >
                      <Icon name={item.icon} />
                    </span>
                    <span
                      className={`${styles.progressLabel} ${
                        index === progressIndex ? styles.activeLabel : ""
                      }`}
                    >
                      {t[item.label]}
                    </span>
                  </div>
                  {index < stepLabels.length - 1 && (
                    <Icon name="arrowRight" className={styles.progressArrow} />
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        <main className={styles.content}>
          {!isOffline && screen === "language" && (
            <section>
              <h1>{t.languageTitle}</h1>
              <p className={styles.description}>{t.languageDescription}</p>
              <div className={styles.languageOptions} role="radiogroup" aria-label={t.languageOption}>
                {(
                  [
                    ["si", t.languageSinhala],
                    ["ta", t.languageTamil],
                    ["en", t.languageEnglish],
                  ] as const
                ).map(([code, label]) => (
                  <button
                    className={`${styles.languageOption} ${
                      language === code ? styles.selectedCard : ""
                    }`}
                    type="button"
                    role="radio"
                    aria-checked={language === code}
                    key={code}
                    onClick={() => setLanguage(code)}
                  >
                    <span>{label}</span>
                    <span className={styles.radioVisual} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </section>
          )}

          {!isOffline && screen === "me" && (
            <section>
              <h1>{t.detailsTitle}</h1>
              <p className={styles.description}>{t.detailsDescription}</p>
              <div className={styles.formFields}>
                {renderField({
                  id: "patient-nic",
                  label: t.nic,
                  value: patient.nic,
                  placeholder: t.nicPlaceholder,
                  error: errors.nic,
                  onChange: (value) => updatePatient("nic", value),
                  inputMode: "text",
                  maxLength: 12,
                })}
                {renderField({
                  id: "patient-name",
                  label: t.fullName,
                  value: patient.fullName,
                  placeholder: t.namePlaceholder,
                  error: errors.fullName,
                  onChange: (value) => updatePatient("fullName", value),
                })}
                {renderField({
                  id: "patient-phone",
                  label: t.contactNumber,
                  value: patient.phone,
                  placeholder: t.phonePlaceholder,
                  error: errors.phone,
                  onChange: (value) =>
                    updatePatient("phone", value.replace(/\D/g, "").slice(0, 10)),
                  type: "tel",
                  inputMode: "numeric",
                  maxLength: 10,
                })}
                {renderField({
                  id: "patient-address",
                  label: t.homeAddress,
                  value: patient.address,
                  placeholder: t.addressPlaceholder,
                  error: errors.address,
                  onChange: (value) => updatePatient("address", value),
                })}
              </div>
            </section>
          )}

          {!isOffline && screen === "guardian" && (
            <section>
              <div className={styles.sectionIcon}>
                <Icon name="group" />
              </div>
              <h1>{t.guardianTitle}</h1>
              <p className={styles.description}>{t.guardianDescription}</p>
              <div className={styles.formFields}>
                {renderField({
                  id: "guardian-name",
                  label: t.fullName,
                  value: guardian.fullName,
                  placeholder: t.namePlaceholder,
                  error: errors.fullName,
                  onChange: (value) => updateGuardian("fullName", value),
                })}
                {renderField({
                  id: "guardian-phone",
                  label: t.contactNumber,
                  value: guardian.phone,
                  placeholder: t.phonePlaceholder,
                  error: errors.phone,
                  onChange: (value) =>
                    updateGuardian("phone", value.replace(/\D/g, "").slice(0, 10)),
                  type: "tel",
                  inputMode: "numeric",
                  maxLength: 10,
                })}
                {renderField({
                  id: "guardian-nic",
                  label: t.nic,
                  value: guardian.nic,
                  placeholder: t.nicPlaceholder,
                  error: errors.nic,
                  onChange: (value) => updateGuardian("nic", value),
                  inputMode: "text",
                  maxLength: 12,
                })}
              </div>
            </section>
          )}

          {!isOffline && screen === "consent" && (
            <section className={styles.agreementScreen}>
              {displayedHospital && (
                <div className={styles.agreementHospital}>
                  <div className={styles.preferredHospital}>
                    <Icon name="lock" />
                    <div>
                      <strong>{hospitalLabel}</strong>
                      <span>{t.chosenByDoctor}</span>
                    </div>
                  </div>
                </div>
              )}
              <div className={styles.agreementHeading}>
                <span className={styles.agreementIcon}>
                  <Icon name="agreement" />
                </span>
                <h1>{t.agreementTitle}</h1>
              </div>
              {language && (
                <AgreementText
                  formCode={formCode}
                  language={language}
                  unavailableText={t.unavailableText}
                  onAvailabilityChange={setAgreementTextAvailable}
                />
              )}
              <strong className={styles.confirmAgreementTitle}>
                {t.confirmAgreement}
              </strong>
              {submitError && (
                <p className={styles.fieldError} role="alert">
                  <Icon name="alert" />
                  <span>{submitError}</span>
                </p>
              )}
              <label
                className={`${styles.agreementCard} ${
                  agreementChecked ? styles.agreementCardChecked : ""
                }`}
              >
                <input
                  type="checkbox"
                  checked={agreementChecked}
                  onChange={(event) => setAgreementChecked(event.target.checked)}
                />
                <span>{t.agreementText}</span>
              </label>
            </section>
          )}

          {!isOffline && screen === "done" && (
            <section className={styles.done}>
              <div className={styles.successIcon}>
                <Icon name="check" />
              </div>
              <h1>{t.receivedTitle}</h1>
              {displayedHospital && (
                <div className={styles.preferredHospital}>
                  <Icon name="hospital" />
                  <div>
                    <strong>{t.chosenHospital}</strong>
                    <span>{hospitalLabel}</span>
                  </div>
                </div>
              )}
              <strong className={styles.smsTitle}>{t.smsPreview}</strong>
              <div className={styles.smsCard}>
                <strong>
                  <Icon name="message" />
                  AKSHI CARE
                </strong>
                <span>{t.smsReceived}</span>
              </div>
            </section>
          )}

          {isOffline && (
            <section className={styles.offline}>
              <div className={styles.sectionIcon}>
                <Icon name="wifi" />
              </div>
              <h1>{t.noInternetTitle}</h1>
              <p className={styles.description}>{t.noInternetDescription}</p>
            </section>
          )}
        </main>

        {screen !== "done" && (
          <footer className={styles.footer}>
            {isOffline ? (
              <>
                <button className={styles.secondaryButton} onClick={previous} type="button">
                  <Icon name="arrowLeft" />
                  {t.back}
                </button>
                <button
                  className={styles.primaryButton}
                  onClick={() => setIsOffline(!navigator.onLine)}
                  type="button"
                >
                  {t.tryAgain}
                  <Icon name="arrowRight" />
                </button>
              </>
            ) : screen === "language" ? (
              <button
                className={styles.primaryButton}
                onClick={next}
                type="button"
                disabled={!language}
              >
                {t.next}
                <Icon name="arrowRight" />
              </button>
            ) : (
              <>
                <button className={styles.secondaryButton} onClick={previous} type="button">
                  <Icon name="arrowLeft" />
                  {t.back}
                </button>
                <button
                  className={styles.primaryButton}
                  onClick={next}
                  type="button"
                  disabled={
                    isSubmitting ||
                    (screen === "consent" &&
                      (!agreementChecked || !agreementTextAvailable || isSample))
                  }
                >
                  {screen === "consent" ? t.submit : t.next}
                  <Icon name="arrowRight" />
                </button>
              </>
            )}
          </footer>
        )}
      </div>
    </div>
  );
}
