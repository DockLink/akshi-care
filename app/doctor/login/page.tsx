"use client";

import Image from "next/image";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { getSignedInStaffRole, signInStaff } from "../../../lib/staff-login";
import styles from "../portal.module.css";

function DoctorPatientIllustration() {
  return (
    <svg
      aria-hidden="true"
      className={styles.loginIllustrationSvg}
      fill="none"
      viewBox="0 0 640 410"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M75 328c0-133 104-241 233-241s233 108 233 241v31H75v-31Z" fill="#fff" fillOpacity=".08" />
      <circle cx="112" cy="104" r="37" fill="#fff" fillOpacity=".08" />
      <circle cx="518" cy="91" r="19" fill="#fff" fillOpacity=".14" />
      <circle cx="486" cy="66" r="5" fill="#fff" fillOpacity=".55" />
      <circle cx="145" cy="58" r="5" fill="#fff" fillOpacity=".5" />
      <path d="M474 119h66v95h-66z" fill="#fff" fillOpacity=".12" />
      <path d="M488 138h36M488 153h25M488 168h31" stroke="#fff" strokeLinecap="round" strokeOpacity=".6" strokeWidth="4" />
      <ellipse className={styles.loginIllustrationGround} cx="327" cy="363" rx="245" ry="19" fill="#fff" fillOpacity=".14" />

      <path d="M370 245c0-45 33-80 77-80h73c45 0 78 35 78 80v99H370v-99Z" fill="#12A8C4" />
      <path d="M393 224c20-25 43-37 74-37h45c36 0 62 25 62 64v13H393v-40Z" fill="#0E8BAE" />
      <path d="M410 269c18-23 45-36 75-36h44c23 0 43 7 59 20v91H410v-75Z" fill="#176C9A" />
      <path d="M434 317c21-14 40-20 62-20 24 0 45 7 65 21" stroke="#65D0D9" strokeLinecap="round" strokeWidth="8" />
      <path d="M480 204v28" stroke="#D59B74" strokeLinecap="round" strokeWidth="16" />

      <path d="M398 85c-6-24 13-46 39-48 24-2 48 10 54 34 8 31-4 77-26 94-12 9-38 7-52-4-18-14-26-49-15-76Z" fill="#E8B58D" />
      <path d="M393 89c-13-36 7-66 37-72 26-5 56 7 66 34 5 13 3 28-2 39-8-16-23-25-38-27-12 16-35 25-63 26Z" fill="#C5D5E3" />
      <path d="M401 64c8-20 22-29 37-31M464 40c12 7 19 17 22 30" stroke="#E4EDF3" strokeLinecap="round" strokeWidth="8" />
      <path d="M399 111c-12-5-20 4-17 16 2 9 10 14 19 11M474 108c8 2 15 0 21-4" stroke="#B57759" strokeLinecap="round" strokeWidth="4" />
      <path d="M404 102c7-8 17-9 24-2M455 99c6-6 14-7 21-2" stroke="#344C76" strokeLinecap="round" strokeWidth="3" />
      <circle cx="419" cy="108" r="3" fill="#142F7A" />
      <circle cx="465" cy="106" r="3" fill="#142F7A" />
      <path d="M433 119c-2 8-5 14-3 17 2 3 7 4 11 2M422 145c9 5 20 4 27-2" stroke="#A9634C" strokeLinecap="round" strokeWidth="3" />
      <path d="M408 100c-3 5-4 11-2 17 7 8 18 8 24 0 2-6 1-13-2-18-6-5-15-5-20 1ZM453 97c-3 5-4 11-2 17 6 8 17 8 23 0 2-6 1-13-2-17-5-5-14-5-19 0Z" stroke="#142F7A" strokeLinecap="round" strokeWidth="3" />
      <path d="M430 106h22M406 108l-12-2M477 105l10-4" stroke="#142F7A" strokeLinecap="round" strokeWidth="3" />
      <path d="M453 151c12-1 22-7 29-17" stroke="#A9634C" strokeLinecap="round" strokeWidth="3" />

      <path d="M84 359c4-80 31-132 88-151l37 16 47-18c41 18 63 64 70 153H84Z" fill="#fff" />
      <path d="M172 208c13 19 27 32 43 39 15-8 28-21 39-40l-17-10h-49l-16 11Z" fill="#12A8C4" />
      <path d="m187 226 28 29 28-29-12-16h-31l-13 16Z" fill="#0D789E" />
      <path d="m215 255-19 21 21 82 22-82-24-21Z" fill="#E8F4F7" />
      <path d="M188 206c7 25 17 40 27 49M241 205c-5 24-14 39-26 50" stroke="#D2E3EB" strokeWidth="4" />
      <path d="M180 223c-15 33-19 75-18 133M251 223c17 34 19 76 17 133" stroke="#D2E3EB" strokeWidth="4" />
      <path d="M190 200c2 26 10 44 25 55 15-10 23-29 26-55l-8-9h-34l-9 9Z" fill="#E8B58D" />
      <ellipse cx="214" cy="126" rx="45" ry="54" fill="#F0C29E" />
      <path d="M169 119c-4-38 15-65 47-67 29-2 50 19 47 54-14-2-25-12-32-24-15 15-36 26-62 28v9Z" fill="#142F7A" />
      <path d="M171 96c9-22 26-33 47-35M230 64c14 8 22 21 23 37" stroke="#31519A" strokeLinecap="round" strokeWidth="8" />
      <path d="M171 120c-11-3-17 4-15 13 2 8 8 12 16 10M255 118c9-3 15 2 14 10-1 7-7 12-15 11" fill="#F0C29E" />
      <path d="M189 123c6-6 14-6 20 0M222 122c6-5 13-5 19 0" stroke="#142F7A" strokeLinecap="round" strokeWidth="3" />
      <circle cx="201" cy="128" r="3" fill="#142F7A" />
      <circle cx="233" cy="127" r="3" fill="#142F7A" />
      <path d="M216 131c-2 8-4 13-2 16 2 2 6 3 9 1M205 155c7 5 16 5 23 0" stroke="#A9634C" strokeLinecap="round" strokeWidth="3" />
      <path d="M198 192c-3 35 14 49 17 51M231 192c4 32-9 46-16 51" stroke="#142F7A" strokeLinecap="round" strokeWidth="5" />
      <circle cx="214" cy="240" r="8" fill="#fff" stroke="#12A8C4" strokeWidth="4" />
      <path d="M277 246c18 20 28 54 35 91" stroke="#12A8C4" strokeLinecap="round" strokeWidth="8" />

      <path d="M250 232c25-25 49-46 75-68 8-7 19 0 14 10l-41 56" fill="#F0C29E" />
      <path d="m328 172 23-22" stroke="#E5F8FA" strokeLinecap="round" strokeWidth="8" />
      <path d="m346 157 12-12" stroke="#12A8C4" strokeLinecap="round" strokeWidth="5" />
      <circle cx="360" cy="141" r="5" fill="#B5F1F4" />
      <path d="M380 142c7-8 16-11 26-9" stroke="#142F7A" strokeLinecap="round" strokeWidth="3" />
      <path d="m348 133 5 7-5 7" stroke="#fff" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
      <circle cx="356" cy="122" r="3" fill="#fff" fillOpacity=".8" />
      <circle cx="368" cy="128" r="2" fill="#fff" fillOpacity=".7" />
    </svg>
  );
}

function FeatureBadges() {
  return (
    <div className={styles.loginBadges}>
      <div className={styles.loginBadge}>
        <span className={styles.loginBadgeIcon}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
            <path d="M7 3.75h7l4 4v12.5H7a2 2 0 0 1-2-2v-12.5a2 2 0 0 1 2-2Z" />
            <path d="M14 4v4h4M9 12h6M9 16h6" />
          </svg>
        </span>
        <span>Patient records</span>
      </div>
      <div className={styles.loginBadge}>
        <span className={styles.loginBadgeIcon}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
            <path d="m12 3 7 3v5c0 4.5-2.8 7.8-7 10-4.2-2.2-7-5.5-7-10V6l7-3Z" />
            <path d="m9 11.5 2 2 4-4" />
          </svg>
        </span>
        <span>Consent forms</span>
      </div>
      <div className={styles.loginBadge}>
        <span className={styles.loginBadgeIcon}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
            <rect x="4" y="5.5" width="16" height="15" rx="2" />
            <path d="M8 3.5v4M16 3.5v4M4 10h16M8 14h3M8 17h6" />
          </svg>
        </span>
        <span>Follow-ups</span>
      </div>
    </div>
  );
}

export default function DoctorLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({ email: "", password: "" });
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    void getSignedInStaffRole().then((role) => {
      if (!cancelled && role === "doctor") router.replace("/doctor");
    });

    return () => {
      cancelled = true;
    };
  }, [router]);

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
    const result = await signInStaff(email.trim(), password, "doctor");
    setIsSubmitting(false);

    if (!result.ok) {
      setFormError(result.error);
      return;
    }

    router.replace("/doctor");
    router.refresh();
  }

  return (
    <main className={`${styles.portal} ${styles.loginPortal}`}>
      <div className={styles.loginBackdrop} aria-hidden="true">
        <svg preserveAspectRatio="xMidYMid slice" viewBox="0 0 1600 1000">
          <path d="M-120 210C190 30 382 55 595 232c210 174 386 241 614 114C1419 244 1518 138 1710 140v-290H-120v360Z" fill="#fff" fillOpacity=".045" />
          <path d="M-70 850c275-185 499-205 725-99 280 131 449 187 697 95 145-54 257-146 368-239" fill="none" stroke="#fff" strokeOpacity=".1" strokeWidth="2" />
          <circle cx="1370" cy="160" r="116" fill="#fff" fillOpacity=".035" />
          <circle cx="1350" cy="710" r="8" fill="#fff" fillOpacity=".25" />
          <circle cx="1452" cy="610" r="4" fill="#fff" fillOpacity=".28" />
          <circle cx="244" cy="780" r="6" fill="#fff" fillOpacity=".2" />
          <circle cx="113" cy="644" r="3" fill="#fff" fillOpacity=".35" />
        </svg>
      </div>

      <div className={styles.loginLayout}>
        <section className={styles.loginStory} aria-label="AKSHI CARE Doctor portal">
          <div className={styles.loginBrand}>
            <span className={styles.loginBrandMark}>
              <Image src="/logo.jpeg" alt="AKSHI CARE" width={94} height={64} priority />
            </span>
            <span>Doctor portal</span>
          </div>

          <div className={styles.loginHeroCopy}>
            <span className={styles.loginEyebrow}>
              <span aria-hidden="true" />
              A clearer view of care
            </span>
            <h1>Caring for every patient&apos;s vision</h1>
            <p>Thoughtful tools for the people who make better sight possible.</p>
          </div>

          <div className={styles.loginIllustration}>
            <DoctorPatientIllustration />
          </div>

          <FeatureBadges />
        </section>

        <section className={styles.loginCard} aria-labelledby="login-title">
          <div className={styles.loginCardTopline}>
            <span className={styles.loginCardMark} aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <path d="M2.5 12s3.3-6 9.5-6 9.5 6 9.5 6-3.3 6-9.5 6-9.5-6-9.5-6Z" />
                <circle cx="12" cy="12" r="2.7" />
              </svg>
            </span>
            <span>SECURE CLINIC ACCESS</span>
          </div>
          <h2 id="login-title">Welcome, Doctor</h2>
          <p className={styles.loginIntro}>Sign in to the Doctor portal</p>

          <form className={styles.loginForm} onSubmit={signIn} noValidate>
            <div className={styles.loginField}>
              <label className={styles.loginFieldLabel} htmlFor="doctor-login-email">Email address</label>
              <div className={styles.loginInputWrap}>
                <span className={styles.loginInputIcon} aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none">
                    <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" />
                    <path d="m5 7 7 5.5L19 7" />
                  </svg>
                </span>
                <input
                  autoComplete="username"
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? "login-email-error" : undefined}
                  className={styles.loginInput}
                  id="doctor-login-email"
                  name="email"
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setErrors((current) => ({ ...current, email: "" }));
                  }}
                  placeholder="name@clinic.com"
                  type="email"
                  value={email}
                />
              </div>
              {errors.email && <span className={styles.error} id="login-email-error" role="alert">{errors.email}</span>}
            </div>

            <div className={styles.loginField}>
              <label className={styles.loginFieldLabel} htmlFor="doctor-login-password">Password</label>
              <div className={styles.loginInputWrap}>
                <span className={styles.loginInputIcon} aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none">
                    <rect x="4.5" y="10" width="15" height="10.5" rx="2.5" />
                    <path d="M8 10V7.5a4 4 0 0 1 8 0V10M12 14v2.5" />
                  </svg>
                </span>
                <input
                  autoComplete="current-password"
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? "login-password-error" : undefined}
                  className={styles.loginInput}
                  id="doctor-login-password"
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
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className={styles.loginPasswordToggle}
                  onClick={() => setShowPassword((visible) => !visible)}
                  type="button"
                >
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    {showPassword ? (
                      <>
                        <path d="M3 3 21 21M10.6 10.7a2 2 0 0 0 2.7 2.7" />
                        <path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c6.2 0 9.5 7 9.5 7a17 17 0 0 1-3.1 3.8M6.2 6.2C3.9 7.8 2.5 12 2.5 12s3.3 7 9.5 7c1.2 0 2.3-.3 3.3-.7" />
                      </>
                    ) : (
                      <>
                        <path d="M2.5 12S5.8 5 12 5s9.5 7 9.5 7-3.3 7-9.5 7-9.5-7-9.5-7Z" />
                        <circle cx="12" cy="12" r="3" />
                      </>
                    )}
                  </svg>
                </button>
              </div>
              {errors.password && <span className={styles.error} id="login-password-error" role="alert">{errors.password}</span>}
            </div>

            {formError && <p className={styles.error} role="alert">{formError}</p>}

            <button className={styles.loginSubmit} disabled={isSubmitting} type="submit">
              <span>{isSubmitting ? "Signing in..." : "Sign in"}</span>
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </button>
          </form>

          <p className={styles.loginCardNote}>
            <span aria-hidden="true">●</span>
            For authorized AKSHI CARE clinical staff
          </p>
        </section>
      </div>
    </main>
  );
}
