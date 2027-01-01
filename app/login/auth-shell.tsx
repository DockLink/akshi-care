import Image from "next/image";
import type { ReactNode } from "react";
import styles from "./auth.module.css";

export default function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <div className={styles.brand}>
          <Image src="/logo.jpeg" alt="AKSHI CARE" width={72} height={50} priority />
          <span className={styles.brandName}>AKSHI CARE</span>
        </div>
        {children}
      </section>
    </main>
  );
}
