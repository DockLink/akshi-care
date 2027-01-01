"use client";

import Link from "next/link";
import { Suspense, useMemo } from "react";
import { clinicalHospitals, useAdminData } from "../admin-data";
import {
  CountCard,
  FilterToolbar,
  PatientDirectory,
  usePatientFilters,
} from "../admin-portal";
import styles from "../admin.module.css";

export default function AdminDashboard() {
  const { patients } = useAdminData();
  const filters = usePatientFilters(patients);
  const visiblePatients = filters.filteredPatients;
  const hospitalCounts = useMemo(() => {
    const counts = new Map<string, number>();
    visiblePatients.forEach((patient) => {
      const hospital = patient.hospital ?? "Hospital not configured";
      counts.set(hospital, (counts.get(hospital) ?? 0) + 1);
    });
    return counts;
  }, [visiblePatients]);
  const awaiting = visiblePatients.filter((patient) => patient.status === "Awaiting approval").length;
  const pending = visiblePatients.filter((patient) => patient.status === "Consent pending").length;
  const approved = visiblePatients.filter((patient) => patient.status === "Approved").length;

  return (
    <section className={styles.page}>
      <div className={styles.pageHeading}>
        <div>
          <h1>Dashboard</h1>
          <p>Review patients and surgery approvals.</p>
        </div>
        <Link className={`${styles.button} ${styles.primary}`} href="/admin/approvals">
          <span aria-hidden="true">☑</span> Review approvals
        </Link>
      </div>

      <FilterToolbar {...filters} exportSource="dashboard" />

      <div className={styles.countGrid}>
        <CountCard count={visiblePatients.length} label="Total patients" icon="♙" />
        <CountCard count={awaiting} label="Awaiting approval" icon="☑" />
        <CountCard count={pending} label="Consent pending" icon="◷" />
        <CountCard count={approved} label="Approved" icon="✓" />
      </div>

      <section className={styles.hospitalCard}>
        <h2>Patients by hospital</h2>
        <div className={styles.hospitalGrid}>
          {clinicalHospitals.map((hospital) => (
            <div className={styles.hospitalCount} key={hospital}>
              <strong>{hospitalCounts.get(hospital) ?? 0}</strong>
              <span>{hospital}</span>
            </div>
          ))}
        </div>
      </section>

      <section className={styles.patientSection}>
        <div className={styles.sectionHeading}>
          <h2>Patients</h2>
          <Link className={`${styles.button} ${styles.secondary}`} href="/admin/patients">View all</Link>
        </div>
        <Suspense fallback={<p className={styles.emptyState}>Loading patients...</p>}>
          <PatientDirectory
            emptyMessage="No patients found."
            from="dashboard"
            patients={visiblePatients.slice(0, 5)}
            showActions
          />
        </Suspense>
      </section>
    </section>
  );
}
