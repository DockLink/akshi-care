"use client";

import { Suspense } from "react";
import { useAdminData } from "../../admin-data";
import { PatientDirectory } from "../../admin-portal";
import styles from "../../admin.module.css";

export default function ApprovalsPage() {
  const { patients } = useAdminData();
  const queue = patients.filter((patient) =>
    patient.consentReceived && patient.status === "Awaiting approval",
  );

  return (
    <section className={styles.page}>
      <div className={styles.pageHeading}>
        <div>
          <h1>Approvals</h1>
          <p>Review patients whose consent has been received.</p>
        </div>
      </div>
      <section className={styles.approvalCount}>
        <strong>{queue.length} awaiting approval</strong>
        <p>Check the surgery schedule before confirming an approval.</p>
      </section>
      <section className={styles.patientSection}>
        <h2 className={styles.sectionTitle}>Approval queue</h2>
        <Suspense fallback={<p className={styles.emptyState}>Loading approvals...</p>}>
          <PatientDirectory
            emptyMessage="No patients are awaiting approval."
            from="approvals"
            patients={queue}
            showActions
          />
        </Suspense>
      </section>
    </section>
  );
}
