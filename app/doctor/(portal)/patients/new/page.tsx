"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { useDoctorData, type Eye, type Patient } from "../../../doctor-data";
import { clinicalNoteDetail, hospitals, isValidNic, parseLensPower } from "../../../doctor-utils";
import LensPowerControl from "../../../lens-power-control";
import { normalizeNic } from "../../../../../lib/patient-data";
import styles from "../../../portal.module.css";

export default function NewPatientPage() {
  const router = useRouter();
  const { draftNic, createPatient } = useDoctorData();
  const [nic, setNic] = useState(draftNic);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [eye, setEye] = useState<Eye | null>(null);
  const [lensPower, setLensPower] = useState("");
  const [hospital, setHospital] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState({ nic: "", name: "", lensPower: "" });
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  async function savePatient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setHasSubmitted(true);
    setFormError("");
    const trimmedNic = normalizeNic(nic);
    const parsedLensPower = parseLensPower(lensPower);
    const nextErrors = {
      nic: isValidNic(trimmedNic) ? "" : "Enter a valid NIC number.",
      name: name.trim() ? "" : "Enter the patient's full name.",
      lensPower: !parsedLensPower.empty && parsedLensPower.value === null
        ? "Enter a valid lens power or leave it empty."
        : "",
    };
    setErrors(nextErrors);
    if (nextErrors.nic || nextErrors.name || nextErrors.lensPower) return;

    setIsSaving(true);
    let saved: Patient;
    try {
      saved = await createPatient({
        nic: trimmedNic,
        name,
        phone,
        eye,
        lensPower: parsedLensPower.value
          ? parsedLensPower.value.toFixed(2)
          : null,
        hospital,
        clinicalNote: clinicalNoteDetail(eye, lensPower, hospital, notes),
      });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Save failed. Try again.");
      setIsSaving(false);
      return;
    }
    router.push(`/doctor/patients/${saved.id}`);
  }

  return (
    <section className={styles.page}>
      <div className={styles.pageHeading}>
        <div>
          <h1>New patient</h1>
          <p>Add patient details and clinical notes.</p>
        </div>
      </div>

      <form noValidate onSubmit={savePatient}>
        {formError && (
          <div className={styles.errorBanner} role="alert">
            <span aria-hidden="true">ⓘ</span>
            <span>{formError}</span>
          </div>
        )}
        {hasSubmitted && !formError && (errors.nic || errors.name || errors.lensPower) && (
          <div className={styles.errorBanner} role="alert">
            <span aria-hidden="true">ⓘ</span>
            <span>Check the highlighted fields before saving.</span>
          </div>
        )}

        <div className={styles.formGrid}>
          <section className={`${styles.formPanel} ${styles.card}`}>
            <h2>Patient details</h2>
            <p>Identity and contact information.</p>
            <label className={styles.field}>
              <span id="new-patient-nic-label">NIC</span>
              <input
                autoComplete="off"
                autoFocus
                aria-labelledby="new-patient-nic-label"
                maxLength={12}
                placeholder="Enter NIC number"
                value={nic}
                id="new-patient-nic"
                aria-invalid={Boolean(errors.nic)}
                aria-describedby={errors.nic ? "new-patient-nic-error" : undefined}
                onChange={(event) => {
                  setNic(event.target.value);
                  setErrors((current) => ({ ...current, nic: "" }));
                }}
              />
              {errors.nic && <span className={styles.error} id="new-patient-nic-error">{errors.nic}</span>}
            </label>
            <label className={styles.field}>
              <span id="new-patient-name-label">Full name</span>
              <input
                autoComplete="name"
                aria-labelledby="new-patient-name-label"
                placeholder="Enter full name"
                value={name}
                id="new-patient-name"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? "new-patient-name-error" : undefined}
                onChange={(event) => {
                  setName(event.target.value);
                  setErrors((current) => ({ ...current, name: "" }));
                }}
              />
              {errors.name && <span className={styles.error} id="new-patient-name-error">{errors.name}</span>}
            </label>
            <label className={styles.field}>
              <span>Contact number <span className={styles.optional}>(optional)</span></span>
              <input
                autoComplete="tel"
                type="tel"
                placeholder="Enter contact number"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
              />
            </label>
          </section>

          <section className={`${styles.formPanel} ${styles.card}`}>
            <h2>Clinical notes</h2>
            <p>Eye, lens power, and hospital preference.</p>
            <span className={styles.sectionLabel}>Eye</span>
            <div className={styles.choiceGrid}>
              {(["RIGHT", "LEFT"] as const).map((value) => (
                <button
                  aria-pressed={eye === value}
                  className={`${styles.choiceButton} ${eye === value ? styles.selected : ""}`}
                  key={value}
                  onClick={() => setEye((current) => current === value ? null : value)}
                  type="button"
                >
                  <span aria-hidden="true">◉</span> {value} eye
                </button>
              ))}
            </div>

            <LensPowerControl
              error={errors.lensPower}
              value={lensPower}
              onChange={(value) => {
                setLensPower(value);
                setErrors((current) => ({ ...current, lensPower: "" }));
              }}
            />

            <span className={styles.sectionLabel}>Preferred hospital <span className={styles.optional}>(optional)</span></span>
            <div className={styles.hospitalChoices}>
              {hospitals.map((option) => (
                <button
                  aria-pressed={hospital === option}
                  className={`${styles.hospitalButton} ${hospital === option ? styles.selected : ""}`}
                  key={option}
                  onClick={() => setHospital((current) => current === option ? null : option)}
                  type="button"
                >
                  {option}
                </button>
              ))}
            </div>
            <label className={styles.field}>
              <span>Notes <span className={styles.optional}>(optional)</span></span>
              <textarea
                placeholder="Add a short note"
                rows={4}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </label>
          </section>
        </div>
        <div className={styles.formActions}>
          <button className={`${styles.button} ${styles.primary}`} disabled={isSaving} type="submit">
            {isSaving ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </section>
  );
}
