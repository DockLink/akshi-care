"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useDoctorData } from "../doctor-data";
import PatientList from "../patient-list";
import { isValidNic } from "../doctor-utils";
import { normalizeNic } from "../../../lib/patient-data";
import styles from "../portal.module.css";

export default function DoctorDashboard() {
  const router = useRouter();
  const { patients, findPatientByNic, setDraftNic, clearSavedPatient } = useDoctorData();
  const [nic, setNic] = useState("");
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const nicMatches = useMemo(() => {
    const query = normalizeNic(nic);
    return query
      ? patients.filter((patient) => normalizeNic(patient.nic).startsWith(query))
      : [];
  }, [patients, nic]);
  const recentPatients = useMemo(
    () => [...patients].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5),
    [patients],
  );

  function searchPatient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearSavedPatient();
    const value = normalizeNic(nic);
    if (!isValidNic(value)) {
      setError("Enter a valid NIC: 9 digits followed by V or X, or 12 digits.");
      setNotFound(false);
      return;
    }

    setError("");
    const patient = findPatientByNic(value);
    if (patient) {
      router.push(`/doctor/patients/${patient.id}`);
      return;
    }

    setDraftNic(value);
    setNotFound(true);
  }

  function openNewPatient() {
    clearSavedPatient();
    setDraftNic("");
    router.push("/doctor/patients/new");
  }

  return (
    <section className={styles.page}>
      <div className={styles.pageHeading}>
        <div>
          <h1>Dashboard</h1>
          <p>Find a patient or create a new record.</p>
        </div>
        <button className={`${styles.button} ${styles.primary}`} onClick={openNewPatient} type="button">
          <span aria-hidden="true">+</span> New Patient
        </button>
      </div>

      <form className={`${styles.searchCard} ${styles.card}`} onSubmit={searchPatient} noValidate>
        <label className={styles.searchLabel} htmlFor="patient-nic">National Identity Card (NIC)</label>
        <div className={styles.searchRow}>
          <input
            autoComplete="off"
            id="patient-nic"
            inputMode="text"
            maxLength={12}
            placeholder="Enter NIC number"
            value={nic}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "nic-error" : undefined}
            onChange={(event) => {
              setNic(event.target.value);
              setError("");
              setNotFound(false);
            }}
          />
          <button className={`${styles.button} ${styles.primary}`} type="submit">Search</button>
        </div>
        {error && <p className={styles.error} id="nic-error" role="alert">{error}</p>}
      </form>

      {nicMatches.length > 0 && (
        <section className={styles.patientSearchMatches} aria-label="Matching patients" aria-live="polite">
          {nicMatches.map((patient) => (
            <Link
              className={styles.patientSearchMatch}
              href={`/doctor/patients/${patient.id}`}
              key={patient.id}
              onClick={clearSavedPatient}
            >
              <span>
                <strong>{patient.name}</strong>
                <small>NIC {patient.nic}</small>
              </span>
              <span>{patient.hospital ?? "Hospital not recorded"}</span>
            </Link>
          ))}
        </section>
      )}

      {notFound ? (
        <section className={`${styles.card} ${styles.searchCard}`} aria-live="polite">
          <h2 className={styles.cardTitle}>Patient not found</h2>
          <p className={styles.cardSubtitle}>No patient matches NIC {normalizeNic(nic)}.</p>
          <button className={`${styles.button} ${styles.primary}`} onClick={() => router.push("/doctor/patients/new")} type="button">
            New Patient
          </button>
        </section>
      ) : (
        <section className={styles.recentSection}>
          <div className={styles.sectionHeading}>
            <h2>Recent patients</h2>
            <Link className={`${styles.button} ${styles.secondary}`} href="/doctor/patients" onClick={clearSavedPatient}>View all</Link>
          </div>
          <PatientList patients={recentPatients} emptyMessage="No patient records yet." />
        </section>
      )}
    </section>
  );
}
