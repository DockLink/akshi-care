"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import QrCodesPage from "../../qr-codes-page";
import styles from "../../portal.module.css";

function DoctorQrCodesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  return (
    <QrCodesPage
      initialFormCode={searchParams.get("form")}
      key={searchParams.get("form") ?? "default"}
      onAdd={() => router.push("/doctor/qr-codes/new")}
      onBack={() => router.push("/doctor/patients")}
      onView={(code) => router.push(`/doctor/qr-codes/${encodeURIComponent(code)}`)}
      onEdit={(code) =>
        router.push(`/doctor/qr-codes/${encodeURIComponent(code)}/edit`)
      }
    />
  );
}

export default function DoctorQrCodesPage() {
  return (
    <Suspense
      fallback={
        <section className={styles.qrCodesPage}>
          <p className={styles.qrEmpty}>Loading consent forms...</p>
        </section>
      }
    >
      <DoctorQrCodesContent />
    </Suspense>
  );
}
