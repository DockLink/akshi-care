"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { signInStaff } from "../../lib/staff-login";
import { staffHomePath } from "../../lib/staff-role";
import AuthShell from "./auth-shell";
import styles from "./auth.module.css";

export default function LoginForm({
  initialError = "",
  initialNotice = "",
}: {
  initialError?: string;
  initialNotice?: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({ email: "", password: "" });
  const [formError, setFormError] = useState(initialError);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = {
      email: !email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
        ? "Enter a valid email address."
        : "",
      password: password ? "" : "Enter your password.",
    };
    setErrors(nextErrors);
    setFormError("");
    if (nextErrors.email || nextErrors.password) return;

    setIsSubmitting(true);
    const result = await signInStaff(email.trim(), password);
    setIsSubmitting(false);

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    router.replace(staffHomePath(result.role));
    router.refresh();
  }

  return (
    <AuthShell>
      <h1 className={styles.title}>Sign in</h1>
      <p className={styles.intro}>Enter your email and password.</p>

      {initialNotice && <p className={styles.notice}>{initialNotice}</p>}

      <form className={styles.form} onSubmit={signIn} noValidate>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="login-email">
            Email address
          </label>
          <input
            autoComplete="username"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "login-email-error" : undefined}
            className={styles.input}
            id="login-email"
            name="email"
            onChange={(event) => {
              setEmail(event.target.value);
              setErrors((current) => ({ ...current, email: "" }));
            }}
            placeholder="name@clinic.com"
            type="email"
            value={email}
          />
          {errors.email && (
            <span className={styles.error} id="login-email-error" role="alert">
              {errors.email}
            </span>
          )}
        </div>

        <div className={styles.field}>
          <div className={styles.labelRow}>
            <label className={styles.label} htmlFor="login-password">
              Password
            </label>
            <Link className={styles.link} href="/forgot-password">
              Forgot password?
            </Link>
          </div>
          <div className={styles.inputWrap}>
            <input
              autoComplete="current-password"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={
                errors.password ? "login-password-error" : undefined
              }
              className={`${styles.input} ${styles.inputWithToggle}`}
              id="login-password"
              name="password"
              onChange={(event) => {
                setPassword(event.target.value);
                setErrors((current) => ({ ...current, password: "" }));
              }}
              placeholder="Enter your password"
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
            <span className={styles.error} id="login-password-error" role="alert">
              {errors.password}
            </span>
          )}
        </div>

        {formError && (
          <p className={styles.formError} role="alert">
            {formError}
          </p>
        )}

        <button className={styles.button} disabled={isSubmitting} type="submit">
          {isSubmitting ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </AuthShell>
  );
}
