import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { io } from "next/cache";
import { getConsentFormDetails } from "@/lib/consent-data";
import EditConsentFormPage from "../../../../edit-consent-form-page";
import styles from "../../../../portal.module.css";

async function DoctorEditConsentFormRoute({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  await io();
  const { code } = await params;
  const details = await getConsentFormDetails(code);
  if (!details) notFound();

  if (details.form.isSample) {
    return (
      <section className={styles.page}>
        <div className={styles.pageHeading}>
          <div>
            <h1>Edit consent form</h1>
            <p>Sample forms cannot be edited.</p>
          </div>
        </div>
        <Link
          className={`${styles.button} ${styles.secondary}`}
          href={`/doctor/qr-codes/${encodeURIComponent(details.form.code)}`}
        >
          Back to consent form
        </Link>
      </section>
    );
  }

  return <EditConsentFormPage details={details} />;
}

export default function DoctorEditConsentFormPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense
      fallback={
        <section className={styles.page}>
          <p>Loading consent form...</p>
        </section>
      }
    >
      <DoctorEditConsentFormRoute params={params} />
    </Suspense>
  );
}
