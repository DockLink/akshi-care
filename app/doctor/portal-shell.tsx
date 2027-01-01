"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useState } from "react";
import type { ReactNode } from "react";
import { signOutStaff } from "../../lib/staff-login";
import styles from "./portal.module.css";
import { useDoctorData } from "./doctor-data";

const navigation = [
  { href: "/doctor", label: "Dashboard", icon: "▦" },
  { href: "/doctor/patients/new", label: "New Patient", icon: "+" },
  { href: "/doctor/patients", label: "Patients", icon: "♙" },
  { href: "/doctor/qr-codes", label: "QR codes", icon: "▧" },
];

function isActive(pathname: string, href: string) {
  if (href === "/doctor") return pathname === href;
  if (href === "/doctor/patients") {
    return pathname === href || (
      pathname.startsWith(`${href}/`) && pathname !== "/doctor/patients/new"
    );
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function PortalLinkList({ pathname, mobile = false }: { pathname: string; mobile?: boolean }) {
  const { setDraftNic, clearSavedPatient } = useDoctorData();

  return (
    <>
      {navigation.map((item) => (
        <Link
          aria-current={isActive(pathname, item.href) ? "page" : undefined}
          className={`${styles.navLink} ${isActive(pathname, item.href) ? styles.navLinkActive : ""}`}
          href={item.href}
          key={item.href}
          onClick={() => {
            clearSavedPatient();
            if (item.href === "/doctor/patients/new") setDraftNic("");
          }}
        >
          <span aria-hidden="true" className={styles.navIcon}>{item.icon}</span>
          <span>{mobile && item.label === "New Patient" ? "New Patient" : item.label}</span>
        </Link>
      ))}
    </>
  );
}

function PathAwarePortalLinks({ mobile }: { mobile: boolean }) {
  const pathname = usePathname();
  return <PortalLinkList mobile={mobile} pathname={pathname} />;
}

function PortalLinks({ mobile = false }: { mobile?: boolean }) {
  return (
    <Suspense fallback={<PortalLinkList mobile={mobile} pathname="" />}>
      <PathAwarePortalLinks mobile={mobile} />
    </Suspense>
  );
}

function LogoutLink({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const { clearSavedPatient } = useDoctorData();
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function logOut() {
    if (isSigningOut) return;
    setIsSigningOut(true);
    clearSavedPatient();
    await signOutStaff();
    router.replace("/login");
    router.refresh();
  }

  return (
    <button
      className={`${styles.logoutLink} ${compact ? styles.logoutCompact : ""}`}
      type="button"
      aria-label="Log out"
      disabled={isSigningOut}
      onClick={() => {
        void logOut();
      }}
    >
      <span aria-hidden="true" className={styles.logoutIcon}>↪</span>
      <span>Log out</span>
    </button>
  );
}

function getMobileBackTarget(pathname: string) {
  if (pathname === "/doctor") return null;
  if (pathname === "/doctor/qr-codes") {
    return { href: "/doctor/patients", label: "Back to patients" };
  }
  if (pathname === "/doctor/qr-codes/new") {
    return { href: "/doctor/qr-codes", label: "Back to QR codes" };
  }
  if (pathname.startsWith("/doctor/qr-codes/") && pathname.endsWith("/edit")) {
    const code = pathname.slice("/doctor/qr-codes/".length, -"/edit".length);
    return {
      href: `/doctor/qr-codes/${code}`,
      label: "Back to consent form",
    };
  }
  if (pathname.startsWith("/doctor/qr-codes/")) {
    return { href: "/doctor/qr-codes", label: "Back to QR codes" };
  }
  if (pathname.startsWith("/doctor/patients/") && pathname !== "/doctor/patients/new") {
    return { href: "/doctor/patients", label: "Back to patients" };
  }
  return { href: "/doctor", label: "Back to dashboard" };
}

function MobileBackButtonContent() {
  const pathname = usePathname();
  const target = getMobileBackTarget(pathname);
  if (!target) return null;

  return (
    <Link
      aria-label={target.label}
      className={styles.mobileBack}
      href={target.href}
      title={target.label}
    >
      <span aria-hidden="true">←</span>
    </Link>
  );
}

function MobileBackButton() {
  return (
    <Suspense fallback={null}>
      <MobileBackButtonContent />
    </Suspense>
  );
}

export default function PortalShell({ children }: { children: ReactNode }) {
  const { isDialogOpen } = useDoctorData();

  return (
    <div className={styles.portal}>
      <aside className={styles.sidebar}>
        <Link href="/doctor" className={styles.desktopBrand}>
          <Image src="/logo.jpeg" alt="AKSHI CARE" width={94} height={64} />
          <span>Doctor portal</span>
        </Link>
        <p className={styles.navHeading}>WORKSPACE</p>
        <nav className={styles.desktopNav} aria-label="Doctor portal">
          <PortalLinks />
        </nav>
        <LogoutLink />
      </aside>

      <header className={styles.mobileHeader}>
        <div className={styles.mobileHeaderBrandGroup}>
          <MobileBackButton />
          <Link href="/doctor" className={styles.mobileBrand}>
            <Image src="/logo.jpeg" alt="AKSHI CARE" width={94} height={64} />
            <span>Doctor portal</span>
          </Link>
        </div>
        <LogoutLink compact />
      </header>

      <main className={styles.main}>{children}</main>

      {!isDialogOpen && (
        <nav className={styles.bottomNav} aria-label="Doctor portal">
          <PortalLinks mobile />
        </nav>
      )}
    </div>
  );
}
