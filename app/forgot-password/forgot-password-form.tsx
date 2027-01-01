"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { requestPasswordReset } from "../../lib/password-reset";
import AuthShell from "../login/auth-shell";
import styles from "../login/auth.module.css";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [formError, setFormError] = useState("");
  const [sentMessage, setSentMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function sendResetLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextEmailError =
      !email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
        ? "Enter a valid email address."
        : "";
    setEmailError(nextEmailError);
    setFormError("");
    if (nextEmailError) return;

    setIsSubmitting(true);
    const result = await requestPasswordReset(email.trim());
    setIsSubmitting(false);

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    setSentMessage(result.message);
  }

  return (
    <AuthShell>
      <h1 className={styles.title}>Forgot password</h1>
      <p className={styles.intro}>
        Enter your email and we will send a reset link if an account exists.
      </p>

      {sentMessage ? (
        <p className={styles.notice}>{sentMessage}</p>
      ) : (
        <form className={styles.form} onSubmit={sendResetLink} noValidate>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="forgot-email">
              Email address
            </label>
            <input
              autoComplete="username"
              aria-invalid={Boolean(emailError)}
              aria-describedby={emailError ? "forgot-email-error" : undefined}
              className={styles.input}
              id="forgot-email"
              name="email"
              onChange={(event) => {
                setEmail(event.target.value);
                setEmailError("");
              }}
              placeholder="name@clinic.com"
              type="email"
              value={email}
            />
            {emailError && (
              <span className={styles.error} id="forgot-email-error" role="alert">
                {emailError}
              </span>
            )}
          </div>

          {formError && (
            <p className={styles.formError} role="alert">
              {formError}
            </p>
          )}

          <button className={styles.button} disabled={isSubmitting} type="submit">
            {isSubmitting ? "Sending..." : "Send reset link"}
          </button>
        </form>
      )}

      <p className={styles.footer}>
        <Link className={styles.link} href="/login">
          Back to sign in
        </Link>
      </p>
    </AuthShell>
  );
}
