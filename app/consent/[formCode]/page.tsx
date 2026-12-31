import type { Metadata } from "next";
import { Suspense } from "react";
import {
  Noto_Sans,
  Noto_Sans_Sinhala,
  Noto_Sans_Tamil,
} from "next/font/google";
import ConsentExperience from "../consent-experience";
import styles from "../consent.module.css";
import { getConsentForm } from "../../../lib/consent-data";

const notoSans = Noto_Sans({
  variable: "--font-noto-sans",
  subsets: ["latin"],
});

const notoSansSinhala = Noto_Sans_Sinhala({
  variable: "--font-noto-sans-sinhala",
  subsets: ["sinhala"],
});

const notoSansTamil = Noto_Sans_Tamil({
  variable: "--font-noto-sans-tamil",
  subsets: ["tamil"],
});

export const metadata: Metadata = {
  title: "Surgery consent | AKSHI CARE",
  description: "Patient surgery consent form",
};

async function ConsentRoute({ formCode }: { formCode: string }) {
  const form = await getConsentForm(formCode);
  if (!form) {
    return (
      <main className={styles.formNotFound}>
        <h1>Form not found</h1>
      </main>
    );
  }

  return <ConsentExperience formCode={form.code} isSample={form.isSample} />;
}

export default function ConsentPage({
  params,
}: {
  params: Promise<{ formCode: string }>;
}) {
  return (
    <div
      className={`${notoSans.variable} ${notoSansSinhala.variable} ${notoSansTamil.variable}`}
    >
      <Suspense
        fallback={
          <main className={styles.formNotFound}>
            <p>Loading consent form...</p>
          </main>
        }
      >
        {params.then(({ formCode }) => (
          <ConsentRoute formCode={formCode} />
        ))}
      </Suspense>
    </div>
  );
}
