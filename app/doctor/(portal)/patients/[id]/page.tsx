"use client";

import Link from "next/link";
import { FormEvent, Suspense, useRef, useState } from "react";
import { useParams } from "next/navigation";
import {
  formatPatientDate,
  useDoctorData,
} from "../../../doctor-data";
import { addToToday, localDateIso } from "../../../doctor-utils";
import styles from "../../../portal.module.css";

const shortcuts = [
  { label: "1 week", days: 7, months: 0 },
  { label: "2 weeks", days: 14, months: 0 },
  { label: "1 month", days: 0, months: 1 },
];

function FollowUpDialog({
  patientName,
  patientId,
  onClose,
}: {
  patientName: string;
  patientId: string;
  onClose: () => void;
}) {
  const { addFollowUp } = useDoctorData();
  const dateInputRef = useRef<HTMLInputElement>(null);
  const [date, setDate] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [selectedChoice, setSelectedChoice] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  function chooseShortcut(days: number, months: number) {
    setDate(addToToday(days, months));
    setSelectedChoice(shortcuts.find((shortcut) => shortcut.days === days && shortcut.months === months)?.label ?? "");
    setError("");
  }

  async function saveFollowUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const today = localDateIso(new Date());
    if (!date) {
      setError("Choose a date for the follow-up.");
      return;
    }
    if (date < today) {
      setError("Choose today or a future date.");
      return;
    }

    setIsSaving(true);
    try {
      await addFollowUp(patientId, date, notes);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Save failed. Try again.");
      setIsSaving(false);
      return;
    }
    onClose();
  }

  return (
    <div
      className={styles.dialogBackdrop}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      role="presentation"
    >
      <section
      aria-labelledby="follow-up-title"
      aria-modal="true"
      className={styles.dialog}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onClose();
        }
      }}
      role="dialog"
      tabIndex={-1}
      >
      <form onSubmit={saveFollowUp} noValidate>
        <div className={styles.dialogHeading}>
          <div>
            <h2 id="follow-up-title">Add follow-up</h2>
            <p>Choose a date for {patientName}.</p>
          </div>
          <button
            aria-label="Close follow-up dialog"
            autoFocus
            className={styles.closeButton}
            onClick={onClose}
            type="button"
          >×</button>
        </div>

        <span className={styles.sectionLabel}>When</span>
        <div className={styles.followUpChoices}>
          {shortcuts.map((shortcut) => (
            <button
              className={`${styles.followUpShortcut} ${selectedChoice === shortcut.label ? styles.selected : ""}`}
              key={shortcut.label}
              onClick={() => chooseShortcut(shortcut.days, shortcut.months)}
              aria-pressed={selectedChoice === shortcut.label}
              type="button"
            >
              {shortcut.label}
            </button>
          ))}
          <button
            className={styles.followUpShortcut}
            onClick={() => {
              setError("");
              setSelectedChoice("Pick a date");
              dateInputRef.current?.focus();
            }}
            aria-pressed={selectedChoice === "Pick a date"}
            type="button"
          >
            Pick a date
          </button>
        </div>

        <label className={styles.dateField}>
          <span id="follow-up-date-label">Follow-up date</span>
          <input
            aria-labelledby="follow-up-date-label"
            aria-describedby={error ? "follow-up-error" : undefined}
            aria-invalid={Boolean(error)}
            min={localDateIso(new Date())}
            ref={dateInputRef}
            required
            type="date"
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              setSelectedChoice("Pick a date");
              setError("");
            }}
          />
          {error && <span className={styles.error} id="follow-up-error" role="alert">{error}</span>}
        </label>

        <label className={styles.field}>
          <span>Notes <span className={styles.optional}>(optional)</span></span>
          <textarea
            placeholder="Add follow-up notes"
            rows={4}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </label>

        <div className={styles.dialogActions}>
          <button className={`${styles.button} ${styles.secondary}`} onClick={onClose} type="button">Cancel</button>
          <button className={`${styles.button} ${styles.primary}`} disabled={isSaving} type="submit">
            {isSaving ? "Saving..." : "Save follow-up"}
          </button>
        </div>
      </form>
      </section>
    </div>
  );
}

export default function PatientRecordPage() {
  return (
    <Suspense fallback={<p className={styles.emptyState}>Loading patient record...</p>}>
      <PatientRecordContent />
    </Suspense>
  );
}

function PatientRecordContent() {
  const { id } = useParams<{ id: string }>();
  const {
    patients,
    isDialogOpen,
    setDialogOpen,
    savedPatientId,
    clearSavedPatient,
  } = useDoctorData();
  const patient = patients.find((entry) => entry.id === id);
  const saved = Boolean(patient && savedPatientId === patient.id);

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

  const followUps = [...patient.followUps].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <section className={styles.page}>
      <div className={styles.pageHeading}>
        <div>
          <h1>Patient record</h1>
          <p>Review clinical notes and follow-up history.</p>
        </div>
        <Link className={`${styles.button} ${styles.primary}`} href={`/doctor/patients/${patient.id}/edit`}>
          Edit patient
        </Link>
      </div>
      {saved && (
        <div className={styles.savedBanner} role="status">
          <span aria-hidden="true">✓</span>
          <span><strong>Saved</strong><br />The patient record was saved.</span>
        </div>
      )}

      <section className={`${styles.card} ${styles.patientSummary}`}>
        <h2>{patient.name}</h2>
        <p className={styles.summaryCaption}>Patient summary</p>
        <dl className={styles.detailsGrid}>
          <div><dt>NIC</dt><dd>{patient.nic}</dd></div>
          <div><dt>Phone</dt><dd>{patient.phone || "Not recorded"}</dd></div>
          <div><dt>Eye</dt><dd>{patient.eye ? `${patient.eye} eye` : "Not recorded"}</dd></div>
          <div><dt>Lens power</dt><dd>{patient.lensPower ? `${patient.lensPower} D` : "Not recorded"}</dd></div>
          <div><dt>Hospital</dt><dd>{patient.hospital ?? "Not recorded"}</dd></div>
          <div>
            <dt>Consent status</dt>
            <dd>
              <span className={`${styles.consentBadge} ${patient.consent === "Consent received" ? "" : styles.consentPending}`}>
                {patient.consent === "Consent received" ? "✓ " : ""}{patient.consent}
              </span>
            </dd>
          </div>
        </dl>
      </section>

      <section className={`${styles.card} ${styles.patientSummary}`}>
        <h2>Guardian</h2>
        <p className={styles.summaryCaption}>Guardian details</p>
        <dl className={styles.detailsGrid}>
          <div><dt>Name</dt><dd>{patient.guardianName || "Not recorded"}</dd></div>
          <div><dt>Phone</dt><dd>{patient.guardianPhone || "Not recorded"}</dd></div>
          <div><dt>NIC</dt><dd>{patient.guardianNic || "Not recorded"}</dd></div>
        </dl>
      </section>

      <section className={`${styles.card} ${styles.historySection}`}>
        <h2>Past notes</h2>
        {patient.notes.length ? (
          <ul className={styles.historyList}>
            {[...patient.notes].sort((a, b) => b.date.localeCompare(a.date)).map((note) => (
              <li className={styles.historyItem} key={note.id}>
                <span aria-hidden="true" className={styles.historyIcon}>▤</span>
                <div>
                  <time>{formatPatientDate(note.date)}</time>
                  <p>{note.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : <p className={styles.emptyState}>No clinical notes recorded.</p>}
      </section>

      <section className={`${styles.card} ${styles.historySection}`}>
        <div className={styles.followUpSectionHeading}>
          <div>
            <h2>Follow-ups</h2>
            <p>Newest first</p>
          </div>
          <button className={`${styles.button} ${styles.primary}`} onClick={() => setDialogOpen(true)} type="button">
            <span aria-hidden="true">+</span> Add follow-up
          </button>
        </div>
        {followUps.length ? (
          <ul className={styles.historyList}>
            {followUps.map((followUp) => (
              <li className={styles.historyItem} key={followUp.id}>
                <span aria-hidden="true" className={styles.historyIcon}>▦</span>
                <div>
                  <time>{formatPatientDate(followUp.date)}</time>
                  <p>{followUp.notes || "Follow-up planned."}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : <p className={styles.emptyState}>No follow-ups planned.</p>}
      </section>
      <div className={styles.recordActions}>
        <Link className={`${styles.button} ${styles.secondary}`} href="/doctor/patients" onClick={clearSavedPatient}>Back to patients</Link>
      </div>

      {isDialogOpen && (
        <FollowUpDialog
          patientId={patient.id}
          patientName={patient.name}
          onClose={() => setDialogOpen(false)}
        />
      )}
    </section>
  );
}
