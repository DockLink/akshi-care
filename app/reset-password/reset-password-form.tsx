"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { updatePassword } from "../../lib/password-reset";
import AuthShell from "../login/auth-shell";
import styles from "../login/auth.module.css";

export default function ResetPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState({ password: "", confirmPassword: "" });
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = {
      password:
        password.length < 8 ? "Password must be at least 8 characters." : "",
      confirmPassword:
        confirmPassword !== password ? "Passwords do not match." : "",
    };
    setErrors(nextErrors);
    setFormError("");
    if (nextErrors.password || nextErrors.confirmPassword) return;

    setIsSubmitting(true);
    const result = await updatePassword(password, confirmPassword);
    setIsSubmitting(false);

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    router.replace("/login?notice=password-updated");
    router.refresh();
  }

  return (
    <AuthShell>
      <h1 className={styles.title}>Reset password</h1>
      <p className={styles.intro}>Choose a new password for your account.</p>

      <form className={styles.form} onSubmit={savePassword} noValidate>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="reset-password">
            New password
          </label>
          <div className={styles.inputWrap}>
            <input
              autoComplete="new-password"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={
                errors.password ? "reset-password-error" : undefined
              }
              className={`${styles.input} ${styles.inputWithToggle}`}
              id="reset-password"
              name="password"
              onChange={(event) => {
                setPassword(event.target.value);
                setErrors((current) => ({ ...current, password: "" }));
              }}
              placeholder="At least 8 characters"
              type={showPassword ? "text" : "password"}
              value={password}
            />
            <button
              className={styles.toggle}
              onClick={() => setShowPassword((visible) => !visible)}
              type="button"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          {errors.password && (
            <span className={styles.error} id="reset-password-error" role="alert">
              {errors.password}
            </span>
          )}
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="reset-confirm-password">
            Confirm password
          </label>
          <div className={styles.inputWrap}>
            <input
              autoComplete="new-password"
              aria-invalid={Boolean(errors.confirmPassword)}
              aria-describedby={
                errors.confirmPassword
                  ? "reset-confirm-password-error"
                  : undefined
              }
              className={`${styles.input} ${styles.inputWithToggle}`}
              id="reset-confirm-password"
              name="confirmPassword"
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                setErrors((current) => ({ ...current, confirmPassword: "" }));
              }}
              placeholder="Re-enter your password"
              type={showConfirmPassword ? "text" : "password"}
              value={confirmPassword}
            />
            <button
              className={styles.toggle}
              onClick={() => setShowConfirmPassword((visible) => !visible)}
              type="button"
            >
              {showConfirmPassword ? "Hide" : "Show"}
            </button>
          </div>
          {errors.confirmPassword && (
            <span
              className={styles.error}
              id="reset-confirm-password-error"
              role="alert"
            >
              {errors.confirmPassword}
            </span>
          )}
        </div>

        {formError && (
          <p className={styles.formError} role="alert">
            {formError}
          </p>
        )}

        <button className={styles.button} disabled={isSubmitting} type="submit">
          {isSubmitting ? "Saving..." : "Save password"}
        </button>
      </form>
    </AuthShell>
  );
}

export function InvalidResetLink() {
  return (
    <AuthShell>
      <h1 className={styles.title}>This link is no longer valid</h1>
      <p className={styles.intro}>
        Request a new reset link, then open it from your email.
      </p>
      <Link className={styles.button} href="/forgot-password">
        Request a new one
      </Link>
      <p className={styles.footer}>
        <Link className={styles.link} href="/login">
          Back to sign in
        </Link>
      </p>
    </AuthShell>
  );
}
