"use client";

import { Suspense } from "react";
import { useAdminData } from "../../admin-data";
import { FilterToolbar, PatientDirectory, usePatientFilters } from "../../admin-portal";
import styles from "../../admin.module.css";

export default function PatientsPage() {
  const { patients } = useAdminData();
  const filters = usePatientFilters(patients);

  return (
    <section className={styles.page}>
      <div className={styles.pageHeading}>
        <div>
          <h1>Patients</h1>
          <p>Find and review patient records.</p>
        </div>
      </div>
      <FilterToolbar {...filters} exportSource="patients" />
      <section className={styles.patientSection}>
        <h2 className={styles.sectionTitle}>Patient directory</h2>
        <Suspense fallback={<p className={styles.emptyState}>Loading patients...</p>}>
          <PatientDirectory from="patients" patients={filters.filteredPatients} showActions />
        </Suspense>
      </section>
    </section>
  );
}
