"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import PatientList from "../../patient-list";
import { useDoctorData } from "../../doctor-data";
import { normalizeNic } from "../../../../lib/patient-data";
import styles from "../../portal.module.css";

export default function PatientsPage() {
  const { patients } = useDoctorData();
  const [query, setQuery] = useState("");
  const filteredPatients = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const nicNeedle = normalizeNic(query);
    return [...patients]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .filter((patient) =>
        !needle || patient.name.toLowerCase().includes(needle) || normalizeNic(patient.nic).includes(nicNeedle),
      );
  }, [patients, query]);

  return (
    <section className={styles.page}>
      <div className={styles.pageHeading}>
        <div>
          <h1>Patients</h1>
          <p>Search and open patient records.</p>
        </div>
        <Link className={`${styles.button} ${styles.primary}`} href="/doctor/patients/new">+ New Patient</Link>
      </div>
      <label className={`${styles.searchCard} ${styles.card}`}>
        <span className={styles.searchLabel}>Search patients</span>
        <input
          autoComplete="off"
          className={styles.listSearchInput}
          placeholder="Search by name or NIC"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <PatientList patients={filteredPatients} emptyMessage={query ? "No patients match your search." : "No patient records yet."} />
    </section>
  );
}
