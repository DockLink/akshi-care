"use client";

import Link from "next/link";
import { FormEvent, Suspense, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  useDoctorData,
  type Eye,
  type FollowUp,
  type Patient,
  type PatientNote,
} from "../../../../doctor-data";
import { hospitals, localDateIso, parseLensPower } from "../../../../doctor-utils";
import LensPowerControl from "../../../../lens-power-control";
import styles from "../../../../portal.module.css";

function createEntryId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function PatientEditor({ patient }: { patient: Patient }) {
  const router = useRouter();
  const { updatePatient } = useDoctorData();
  const [name, setName] = useState(patient.name);
  const [phone, setPhone] = useState(patient.phone);
  const [address, setAddress] = useState(patient.address);
  const [eye, setEye] = useState<Eye | null>(patient.eye);
  const [lensPower, setLensPower] = useState(patient.lensPower ?? "");
  const [hospital, setHospital] = useState(patient.hospital ?? "");
  const [notes, setNotes] = useState(patient.notes);
  const [followUps, setFollowUps] = useState(patient.followUps);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  function updateNote(index: number, changes: Partial<PatientNote>) {
    setNotes((current) => current.map((note, noteIndex) =>
      noteIndex === index ? { ...note, ...changes } : note,
    ));
  }

  function updateFollowUp(index: number, changes: Partial<FollowUp>) {
    setFollowUps((current) => current.map((followUp, followUpIndex) =>
      followUpIndex === index ? { ...followUp, ...changes } : followUp,
    ));
  }

  async function savePatient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) {
      setError("Enter the patient's full name.");
      return;
    }
    const parsedLensPower = parseLensPower(lensPower);
    if (!parsedLensPower.empty && parsedLensPower.value === null) {
      setError("Enter a valid lens power or leave it empty.");
      return;
    }
    if (notes.some((note) => !note.date || !note.detail.trim())) {
      setError("Each clinical note needs a date and details.");
      return;
    }
    if (followUps.some((followUp) => !followUp.date)) {
      setError("Each follow-up needs a date.");
      return;
    }

    setIsSaving(true);
    try {
      await updatePatient(patient.id, {
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        eye,
        lensPower: parsedLensPower.value ? parsedLensPower.value.toFixed(2) : null,
        hospital: hospital || null,
        notes: notes.map((note) => ({ ...note, detail: note.detail.trim() })),
        followUps: followUps.map((followUp) => ({ ...followUp, notes: followUp.notes.trim() })),
      });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Save failed. Try again.");
      setIsSaving(false);
      return;
    }
    router.push(`/doctor/patients/${patient.id}`);
  }

  return (
    <section className={styles.page}>
      <div className={styles.pageHeading}>
        <div>
          <h1>Edit patient record</h1>
          <p>Update patient details and history.</p>
        </div>
      </div>

      <form noValidate onSubmit={savePatient}>
        {error && (
          <p className={styles.errorBanner} role="alert">
            <span aria-hidden="true">ⓘ</span>{error}
          </p>
        )}

        <div className={styles.formGrid}>
          <section className={`${styles.formPanel} ${styles.card}`}>
            <h2>Patient details</h2>
            <p>Identity and contact information.</p>
            <label className={styles.field}>
              <span>NIC</span>
              <input autoComplete="off" disabled value={patient.nic} />
            </label>
            <label className={styles.field}>
              <span>Full name</span>
              <input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} />
            </label>
            <label className={styles.field}>
              <span>Contact number <span className={styles.optional}>(optional)</span></span>
              <input autoComplete="tel" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />
            </label>
            <label className={styles.field}>
              <span>Home address <span className={styles.optional}>(optional)</span></span>
              <textarea rows={3} value={address} onChange={(event) => setAddress(event.target.value)} />
            </label>
          </section>

          <section className={`${styles.formPanel} ${styles.card}`}>
            <h2>Clinical details</h2>
            <p>Update the affected eye, lens power, and hospital.</p>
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
              value={lensPower}
              onChange={setLensPower}
            />
            <span className={styles.sectionLabel}>Preferred hospital</span>
            <div className={styles.hospitalChoices}>
              <button
                aria-pressed={!hospital}
                className={`${styles.hospitalButton} ${!hospital ? styles.selected : ""}`}
                onClick={() => setHospital("")}
                type="button"
              >
                Not selected
              </button>
              {hospitals.map((option) => (
                <button
                  aria-pressed={hospital === option}
                  className={`${styles.hospitalButton} ${hospital === option ? styles.selected : ""}`}
                  key={option}
                  onClick={() => setHospital((current) => current === option ? "" : option)}
                  type="button"
                >
                  {option}
                </button>
              ))}
            </div>
          </section>

          <section className={`${styles.formPanel} ${styles.card}`}>
            <div className={styles.followUpSectionHeading}>
              <div>
                <h2>Past notes</h2>
                <p>Edit previous notes or add one.</p>
              </div>
              <button
                className={`${styles.button} ${styles.secondary}`}
                onClick={() => setNotes((current) => [
                  ...current,
                  { id: createEntryId("note"), detail: "", date: localDateIso(new Date()) },
                ])}
                type="button"
              >
                + Add note
              </button>
            </div>
            {notes.map((note, index) => (
              <article className={`${styles.historyItem} ${styles.historyEditItem}`} key={note.id}>
                <label className={styles.field}>
                  <span>Note date</span>
                  <input
                    type="date"
                    value={note.date}
                    onChange={(event) => updateNote(index, { date: event.target.value })}
                  />
                </label>
                <label className={styles.field}>
                  <span>Note details</span>
                  <textarea
                    rows={3}
                    value={note.detail}
                    onChange={(event) => updateNote(index, { detail: event.target.value })}
                  />
                </label>
              </article>
            ))}
            {notes.length === 0 && <p className={styles.emptyState}>No clinical notes recorded.</p>}
          </section>

          <section className={`${styles.formPanel} ${styles.card}`}>
            <div className={styles.followUpSectionHeading}>
              <div>
                <h2>Follow-ups</h2>
                <p>Edit previous follow-ups or add one.</p>
              </div>
              <button
                className={`${styles.button} ${styles.secondary}`}
                onClick={() => setFollowUps((current) => [
                  ...current,
                  { id: createEntryId("follow-up"), date: localDateIso(new Date()), notes: "", createdAt: new Date().toISOString() },
                ])}
                type="button"
              >
                + Add follow-up
              </button>
            </div>
            {followUps.map((followUp, index) => (
              <article className={`${styles.historyItem} ${styles.historyEditItem}`} key={followUp.id}>
                <label className={styles.field}>
                  <span>Follow-up date</span>
                  <input
                    type="date"
                    value={followUp.date}
                    onChange={(event) => updateFollowUp(index, { date: event.target.value })}
                  />
                </label>
                <label className={styles.field}>
                  <span>Follow-up notes <span className={styles.optional}>(optional)</span></span>
                  <textarea
                    rows={3}
                    value={followUp.notes}
                    onChange={(event) => updateFollowUp(index, { notes: event.target.value })}
                  />
                </label>
              </article>
            ))}
            {followUps.length === 0 && <p className={styles.emptyState}>No follow-ups planned.</p>}
          </section>
        </div>

        <div className={styles.formActions}>
          <Link className={`${styles.button} ${styles.secondary}`} href={`/doctor/patients/${patient.id}`}>
            Cancel
          </Link>
          <button className={`${styles.button} ${styles.primary}`} disabled={isSaving} type="submit">
            {isSaving ? "Saving..." : "Save changes"}
          </button>
        </div>
      </form>
    </section>
  );
}

export default function EditPatientPage() {
  return (
    <Suspense fallback={<p className={styles.emptyState}>Loading patient record...</p>}>
      <EditPatientContent />
    </Suspense>
  );
}

function EditPatientContent() {
  const { id } = useParams<{ id: string }>();
  const { patients } = useDoctorData();
  const patient = patients.find((entry) => entry.id === id);

  if (!patient) {
    return (
      <section className={styles.page}>
        <div className={`${styles.card} ${styles.searchCard}`}>
          <h1>Patient record not found</h1>
          <p className={styles.cardSubtitle}>This patient record is not available.</p>
          <Link className={`${styles.button} ${styles.primary}`} href="/doctor/patients">Back to patients</Link>
        </div>
      </section>
    );
  }

  return <PatientEditor key={patient.id} patient={patient} />;
}
