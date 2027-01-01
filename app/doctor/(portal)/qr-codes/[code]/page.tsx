import { Suspense } from "react";
import { notFound } from "next/navigation";
import { io } from "next/cache";
import { getConsentFormDetails } from "@/lib/consent-data";
import ViewConsentFormPage from "../../../view-consent-form-page";
import styles from "../../../portal.module.css";

async function DoctorViewConsentFormRoute({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  await io();
  const { code } = await params;
  const details = await getConsentFormDetails(code);
  if (!details) notFound();
  return <ViewConsentFormPage details={details} />;
}

export default function DoctorViewConsentFormPage({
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
      <DoctorViewConsentFormRoute params={params} />
    </Suspense>
  );
}
