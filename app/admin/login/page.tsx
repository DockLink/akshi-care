"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { getSignedInStaffRole, signInStaff } from "../../../lib/staff-login";
import styles from "../admin.module.css";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    void getSignedInStaffRole().then((role) => {
      if (!cancelled && role === "admin") router.replace("/admin");
    });

    return () => {
      cancelled = true;
    };
  }, [router]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
    setEmailError(!email.trim() ? "Enter your email address." : !validEmail ? "Enter a valid email address." : "");
    setPasswordError(password ? "" : "Enter your password.");
    setFormError("");
    if (!validEmail || !password) return;

    setIsSubmitting(true);
    const result = await signInStaff(email.trim(), password, "admin");
    setIsSubmitting(false);

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    router.replace("/admin");
    router.refresh();
  }

  return (
    <main className={styles.loginPage}>
      <form className={styles.loginCard} onSubmit={signIn} noValidate>
        <div className={styles.loginBrand}>
          <Image src="/logo.jpeg" alt="AKSHI CARE" width={94} height={64} priority />
          <span>Admin portal</span>
        </div>
        <h1>Sign in</h1>
        <p className={styles.loginSubtitle}>Use your admin account to continue.</p>

        <label className={styles.loginField}>
          <span>Email address</span>
          <input
            autoComplete="username"
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? "admin-email-error" : undefined}
            type="email"
            value={email}
            placeholder="Enter email address"
            onChange={(event) => {
              setEmail(event.target.value);
              setEmailError("");
            }}
          />
          {emailError && <span className={styles.fieldError} id="admin-email-error" role="alert">{emailError}</span>}
        </label>

        <label className={styles.loginField}>
          <span>Password</span>
          <input
            autoComplete="current-password"
            aria-invalid={Boolean(passwordError)}
            aria-describedby={passwordError ? "admin-password-error" : undefined}
            type="password"
            value={password}
            placeholder="Enter password"
            onChange={(event) => {
              setPassword(event.target.value);
              setPasswordError("");
            }}
          />
          {passwordError && <span className={styles.fieldError} id="admin-password-error" role="alert">{passwordError}</span>}
        </label>
        {formError && <p className={styles.fieldError} role="alert">{formError}</p>}
        <button className={`${styles.button} ${styles.primary} ${styles.loginButton}`} disabled={isSubmitting} type="submit">
          {isSubmitting ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </main>
  );
}
