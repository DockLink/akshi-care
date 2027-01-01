"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import {
  formatLensPower,
  getApprovalActionState,
  getApprovalBlockReason,
  getUnusualSurgeryDayWarning,
  localDateIso,
  useAdminData,
} from "../../../admin-data";
import { ApprovalDialog, CalendarGlyph, ClockGlyph, StatusBadge } from "../../../admin-portal";
import styles from "../../../admin.module.css";

function PatientDetailContent() {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const from = searchParams.get("from");
  const returnTo = from === "patients" || from === "approvals" ? `/admin/${from}` : "/admin";
  const { patients, isDialogOpen, setDialogOpen, saveApproval, updateSchedule } = useAdminData();
  const patient = patients.find((entry) => entry.id === id);
  const [fieldError, setFieldError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const today = localDateIso(new Date());

  if (!patient) {
    return (
      <section className={styles.page}>
        <div className={styles.card}>
          <h1>Patient not found</h1>
          <p className={styles.cardSubtitle}>This mock patient record is not available in the current session.</p>
          <Link className={`${styles.button} ${styles.primary}`} href={returnTo}>Back</Link>
        </div>
      </section>
    );
  }

  const currentPatient = patient;
  const approved = currentPatient.status === "Approved";
  const consentPending = currentPatient.status === "Consent pending";
  const unusualDayWarning = getUnusualSurgeryDayWarning(currentPatient);
  const approval = getApprovalActionState(currentPatient, today);
  const approvalToneClass = approval.tone === "ready"
    ? styles.primary
    : approval.tone === "incomplete"
      ? styles.approveIncomplete
      : approval.tone === "pending"
        ? styles.approvePending
        : styles.approveDone;

  function attemptApproval() {
    const reason = getApprovalBlockReason(currentPatient, today);
    if (reason) {
      setFieldError(reason);
      return;
    }
    setFieldError("");
    setDialogOpen(true);
  }

  async function confirmApproval() {
    setSaving(true);
    try {
      await saveApproval(currentPatient.id);
      setDialogOpen(false);
      setSaved(true);
    } catch (error) {
      setFieldError(error instanceof Error ? error.message : "Could not save the surgery approval.");
    }
    setSaving(false);
  }

  return (
    <section className={styles.page}>
      <div className={styles.detailHeading}>
        <Link aria-label="Back" className={styles.backButton} href={returnTo}>←</Link>
        <div>
          <h1>Patient detail</h1>
          <p>Review the surgery schedule before approval.</p>
        </div>
      </div>

      {saved && (
        <div className={styles.savedBanner} role="status">
          <span aria-hidden="true">✓</span>
          <div><strong>Saved</strong><p>Surgery approval saved. An SMS will be sent.</p></div>
        </div>
      )}
      {fieldError && (
        <p className={styles.errorBanner} role="alert">
          <span aria-hidden="true">ⓘ</span>{fieldError}
        </p>
      )}
      {consentPending && (
        <p className={styles.infoBanner} role="status">Waiting for patient consent.</p>
      )}
      {currentPatient.hospitalMismatch && (
        <p className={styles.warningBanner} role="status">
          The doctor hospital is {currentPatient.hospital ?? "not set"}, and the submitted consent hospital is {currentPatient.consentHospital ?? "not set"}. Both values were kept.
        </p>
      )}
      {currentPatient.phoneMismatch && (
        <p className={styles.warningBanner} role="status">
          The doctor contact number and the consent form contact number are different.
        </p>
      )}

      <div className={styles.detailGrid}>
        <section className={styles.summaryCard}>
          <h2>{currentPatient.name}</h2>
          <p className={styles.cardSubtitle}>Patient summary</p>
          <dl className={styles.patientDetails}>
            <div><dt>NIC</dt><dd>{currentPatient.nic}</dd></div>
            <div><dt>Contact</dt><dd>{currentPatient.phone || "Not recorded"}</dd></div>
            <div><dt>Eye</dt><dd>{currentPatient.eye ? `${currentPatient.eye} eye` : "Not recorded"}</dd></div>
            <div><dt>Lens power</dt><dd>{formatLensPower(currentPatient.lensPower)}</dd></div>
            <div><dt>Hospital</dt><dd>{currentPatient.hospital ?? "Hospital not configured"}</dd></div>
          </dl>
          <StatusBadge status={currentPatient.status} />
          {currentPatient.consentReceived && <p className={styles.consentCopy}>Patient consent has been received.</p>}
        </section>

        <section className={`${styles.summaryCard} ${styles.guardianCard}`}>
          <h2>Guardian</h2>
          <p className={styles.cardSubtitle}>Guardian details</p>
          <dl className={styles.patientDetails}>
            <div><dt>Name</dt><dd>{currentPatient.guardianName || "Not recorded"}</dd></div>
            <div><dt>Contact</dt><dd>{currentPatient.guardianPhone || "Not recorded"}</dd></div>
            <div><dt>NIC</dt><dd>{currentPatient.guardianNic || "Not recorded"}</dd></div>
          </dl>
        </section>

        <section className={styles.scheduleCard}>
          <h2>Surgery schedule</h2>
          <div className={styles.scheduleFields}>
            <label>
              <span>Surgery date</span>
              <span className={styles.compactScheduleField}>
                <CalendarGlyph />
                <input
                  aria-invalid={Boolean(fieldError && !currentPatient.surgeryDate)}
                  disabled={approved || consentPending}
                  min={today}
                  type="date"
                  value={currentPatient.surgeryDate}
                  onChange={(event) => {
                    updateSchedule(currentPatient.id, event.target.value, currentPatient.surgeryTime);
                    setFieldError("");
                    setSaved(false);
                  }}
                />
              </span>
            </label>
            <label>
              <span>Surgery time</span>
              <span className={styles.compactScheduleField}>
                <ClockGlyph />
                <input
                  aria-invalid={Boolean(fieldError && !currentPatient.surgeryTime)}
                  disabled={approved || consentPending}
                  type="time"
                  value={currentPatient.surgeryTime}
                  onChange={(event) => {
                    updateSchedule(currentPatient.id, currentPatient.surgeryDate, event.target.value);
                    setFieldError("");
                    setSaved(false);
                  }}
                />
              </span>
            </label>
          </div>
          {fieldError && (!currentPatient.surgeryDate || !currentPatient.surgeryTime) && (
            <p className={styles.fieldError}>Select a surgery date and time.</p>
          )}
          {unusualDayWarning && (
            <p className={styles.warningBanner} role="status">
              {unusualDayWarning}
            </p>
          )}
        </section>
      </div>

      <div className={styles.detailActions}>
        <button
          className={`${styles.button} ${approvalToneClass}`}
          disabled={approval.disabled}
          onClick={attemptApproval}
          title={approval.reason || undefined}
          type="button"
        >
          <span aria-hidden="true">✓</span> {approval.label}
        </button>
      </div>

      {isDialogOpen && (
        <ApprovalDialog
          date={currentPatient.surgeryDate}
          eye={`${currentPatient.eye} eye`}
          hospital={currentPatient.hospital ?? "Hospital not configured"}
          name={currentPatient.name}
          onCancel={() => setDialogOpen(false)}
          onConfirm={confirmApproval}
          saving={saving}
          time={currentPatient.surgeryTime}
        />
      )}
    </section>
  );
}

export default function PatientDetailPage() {
  return (
    <Suspense fallback={<p className={styles.emptyState}>Loading patient record...</p>}>
      <PatientDetailContent />
    </Suspense>
  );
}
