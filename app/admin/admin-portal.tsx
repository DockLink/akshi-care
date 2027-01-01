"use client";

import Image from "next/image";
import Link from "next/link";
import { Suspense, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { signOutStaff } from "../../lib/staff-login";
import {
  formatAdminDate,
  formatAdminTime,
  getApprovalActionState,
  getApprovalBlockReason,
  getUnusualSurgeryDayWarning,
  hospitals,
  localDateIso,
  type AdminPatient,
  type ApprovalStatus,
  useAdminData,
} from "./admin-data";
import { normalizeNic } from "../../lib/patient-data";
import { exportAdminData, type AdminExportFormat, type AdminExportSource } from "../../lib/admin-export";
import styles from "./admin.module.css";

const navigation = [
  { href: "/admin", label: "Dashboard", icon: "▦" },
  { href: "/admin/patients", label: "Patients", icon: "♙" },
  { href: "/admin/approvals", label: "Approvals", icon: "☑" },
];

function activePage(pathname: string, from: string) {
  if (pathname.startsWith("/admin/patients/") && pathname !== "/admin/patients") {
    return from === "patients" || from === "approvals" ? `/admin/${from}` : "/admin";
  }
  if (pathname.startsWith("/admin/approvals")) return "/admin/approvals";
  if (pathname.startsWith("/admin/patients")) return "/admin/patients";
  return "/admin";
}

function PortalNavigation({ mobile = false }: { mobile?: boolean }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { patients } = useAdminData();
  const currentPage = activePage(pathname, searchParams.get("from") ?? "");
  const awaitingCount = patients.filter((patient) => patient.status === "Awaiting approval").length;

  return (
    <>
      {navigation.map((item) => {
        const active = currentPage === item.href;
        return (
          <Link
            aria-current={active ? "page" : undefined}
            className={`${styles.navLink} ${active ? styles.navLinkActive : ""}`}
            href={item.href}
            key={item.href}
          >
            <span aria-hidden="true" className={styles.navIcon}>{item.icon}</span>
            <span>{item.label}</span>
            {item.href === "/admin/approvals" && awaitingCount > 0 && (
              <span className={styles.navBadge}>{awaitingCount}</span>
            )}
            {mobile && item.href === "/admin/approvals" && <span className={styles.srOnly}>{awaitingCount} awaiting</span>}
          </Link>
        );
      })}
    </>
  );
}

function AdminLogoutButton({ mobile = false }: { mobile?: boolean }) {
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function logOut() {
    if (isSigningOut) return;
    setIsSigningOut(true);
    await signOutStaff();
    router.replace("/login");
    router.refresh();
  }

  return (
    <button
      className={mobile ? styles.mobileLogout : styles.logoutLink}
      type="button"
      aria-label="Log out"
      disabled={isSigningOut}
      onClick={() => {
        void logOut();
      }}
    >
      <span aria-hidden="true" className={mobile ? undefined : styles.navIcon}>↪</span>
      <span>Log out</span>
    </button>
  );
}

function ShellContent({ children }: { children: ReactNode }) {
  const { isDialogOpen } = useAdminData();

  return (
    <div className={styles.portal}>
      <aside className={styles.sidebar}>
        <Link className={styles.desktopBrand} href="/admin" aria-label="AKSHI CARE Admin portal">
          <Image src="/logo.jpeg" alt="AKSHI CARE" width={94} height={64} />
          <span>Admin portal</span>
        </Link>
        <p className={styles.navHeading}>WORKSPACE</p>
        <nav aria-label="Admin portal" className={styles.desktopNav}>
          <PortalNavigation />
        </nav>
        <AdminLogoutButton />
      </aside>

      <header className={styles.mobileHeader}>
        <Link className={styles.mobileBrand} href="/admin" aria-label="AKSHI CARE Admin portal">
          <Image src="/logo.jpeg" alt="AKSHI CARE" width={94} height={64} />
          <span>Admin portal</span>
        </Link>
        <AdminLogoutButton mobile />
      </header>

      <main className={styles.main}>{children}</main>

      {!isDialogOpen && (
        <nav aria-label="Admin portal" className={styles.bottomNav}>
          <PortalNavigation mobile />
        </nav>
      )}
    </div>
  );
}

export default function AdminPortalShell({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className={styles.portal}><main className={styles.main}>{children}</main></div>}>
      <ShellContent>{children}</ShellContent>
    </Suspense>
  );
}

export type PatientFilters = {
  query: string;
  hospital: string;
  dateRange: string;
  setQuery: (value: string) => void;
  setHospital: (value: string) => void;
  setDateRange: (value: string) => void;
  filteredPatients: AdminPatient[];
};

export function usePatientFilters(patients: AdminPatient[]): PatientFilters {
  const [query, setQuery] = useState("");
  const [hospital, setHospital] = useState("");
  const [dateRange, setDateRange] = useState("");
  const [earliestDate, setEarliestDate] = useState("");
  const filteredPatients = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const nicNeedle = normalizeNic(query);

    return patients.filter((patient) => {
      const matchesQuery = !needle ||
        normalizeNic(patient.nic).includes(nicNeedle) ||
        patient.name.toLowerCase().includes(needle);
      const matchesHospital = !hospital ||
        (hospital === "Hospital not configured" ? !patient.hospital : patient.hospital === hospital);
      const matchesDate = !dateRange || patient.createdAt.slice(0, 10) >= earliestDate;
      return matchesQuery && matchesHospital && matchesDate;
    });
  }, [patients, query, hospital, dateRange, earliestDate]);

  function changeDateRange(value: string) {
    setDateRange(value);
    if (!value) {
      setEarliestDate("");
      return;
    }
    const earliest = new Date();
    earliest.setDate(earliest.getDate() - Number(value));
    setEarliestDate(
      `${earliest.getFullYear()}-${`${earliest.getMonth() + 1}`.padStart(2, "0")}-${`${earliest.getDate()}`.padStart(2, "0")}`,
    );
  }

  return { query, hospital, dateRange, setQuery, setHospital, setDateRange: changeDateRange, filteredPatients };
}

export function FilterToolbar({
  query,
  hospital,
  dateRange,
  setQuery,
  setHospital,
  setDateRange,
  filteredPatients,
  exportSource,
}: PatientFilters & { exportSource: AdminExportSource }) {
  const [exportMessage, setExportMessage] = useState("");

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
  }

  function updateQuery(value: string) {
    setQuery(value);
    setExportMessage("");
  }

  function updateHospital(value: string) {
    setHospital(value);
    setExportMessage("");
  }

  function updateDateRange(value: string) {
    setDateRange(value);
    setExportMessage("");
  }

  function exportFiltered(format: AdminExportFormat) {
    try {
      exportAdminData(format, {
        source: exportSource,
        patients: filteredPatients,
        filters: { query, hospital, dateRange },
      });
      setExportMessage(
        format === "excel"
          ? `Excel file downloaded with ${filteredPatients.length} filtered patient${filteredPatients.length === 1 ? "" : "s"}.`
          : `PDF file downloaded with ${filteredPatients.length} filtered patient${filteredPatients.length === 1 ? "" : "s"}.`,
      );
    } catch {
      setExportMessage("The export could not be created. Please try again.");
    }
  }

  return (
    <form className={styles.filterCard} onSubmit={submitSearch}>
      <label className={styles.nicLabel} htmlFor="admin-nic-search">National Identity Card (NIC)</label>
      <div className={styles.searchRow}>
        <span aria-hidden="true" className={styles.searchIcon}>⌕</span>
        <input
          autoComplete="off"
          id="admin-nic-search"
          inputMode="search"
          placeholder="Enter NIC number"
          value={query}
          onChange={(event) => updateQuery(event.target.value)}
        />
        <button className={`${styles.button} ${styles.primary}`} type="submit">Search</button>
      </div>
      <div className={styles.filterRow}>
        <label>
          <span>Hospital</span>
          <select value={hospital} onChange={(event) => updateHospital(event.target.value)}>
            <option value="">All hospitals</option>
            {hospitals.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label>
          <span>Date range</span>
          <select value={dateRange} onChange={(event) => updateDateRange(event.target.value)}>
            <option value="">All dates</option>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
          </select>
        </label>
      </div>
      <div className={styles.exportRow}>
        <p className={styles.exportHint}>
          {filteredPatients.length === 0
            ? "No patients match the current filters. You can still export an empty file."
            : `Export the ${filteredPatients.length} patient${filteredPatients.length === 1 ? "" : "s"} that ${filteredPatients.length === 1 ? "matches" : "match"} the current filters.`}
        </p>
        <div className={styles.exportActions}>
          <button
            className={`${styles.button} ${styles.secondary}`}
            onClick={() => exportFiltered("excel")}
            type="button"
          >
            Export Excel
          </button>
          <button
            className={`${styles.button} ${styles.secondary}`}
            onClick={() => exportFiltered("pdf")}
            type="button"
          >
            Export PDF
          </button>
        </div>
      </div>
      {exportMessage && <p className={styles.exportStatus} role="status">{exportMessage}</p>}
    </form>
  );
}

export function StatusBadge({ status }: { status: ApprovalStatus }) {
  const icon = status === "Approved" ? "✓" : status === "Consent pending" ? "…" : "◷";
  const tone = status === "Approved"
    ? styles.approved
    : status === "Consent pending"
      ? styles.pending
      : styles.awaiting;
  return (
    <span className={`${styles.statusBadge} ${tone}`}>
      <span aria-hidden="true">{icon}</span>{status}
    </span>
  );
}

export function ApprovalDialog({
  name,
  eye,
  hospital,
  date,
  time,
  onCancel,
  onConfirm,
  saving,
}: {
  name: string;
  eye: string;
  hospital: string;
  date: string;
  time: string;
  onCancel: () => void;
  onConfirm: () => void;
  saving: boolean;
}) {
  return (
    <div
      className={styles.dialogBackdrop}
      onClick={(event) => {
        if (event.target === event.currentTarget && !saving) onCancel();
      }}
      role="presentation"
    >
      <section
        aria-labelledby="approval-dialog-title"
        aria-modal="true"
        className={styles.dialog}
        onKeyDown={(event) => {
          if (event.key === "Escape" && !saving) onCancel();
        }}
        role="dialog"
        tabIndex={-1}
      >
        <div className={styles.dialogHeading}>
          <h2 id="approval-dialog-title">Confirm approval</h2>
          <button
            aria-label="Close dialog"
            autoFocus
            className={styles.closeButton}
            disabled={saving}
            onClick={onCancel}
            type="button"
          >×</button>
        </div>
        <dl className={styles.confirmDetails}>
          <div className={styles.confirmName}><dt>Name</dt><dd>{name}</dd></div>
          <div><dt>Eye</dt><dd>{eye}</dd></div>
          <div><dt>Hospital</dt><dd>{hospital}</dd></div>
          <div><dt>Date</dt><dd>{formatAdminDate(date)}</dd></div>
          <div><dt>Time</dt><dd>{formatAdminTime(time)}</dd></div>
        </dl>
        <p className={styles.smsNotice}>An SMS will be sent.</p>
        <div className={styles.dialogActions}>
          <button className={`${styles.button} ${styles.secondary}`} disabled={saving} onClick={onCancel} type="button">Cancel</button>
          <button className={`${styles.button} ${styles.primary}`} disabled={saving} onClick={onConfirm} type="button">
            {saving ? "Saving…" : "Confirm approval"}
          </button>
        </div>
      </section>
    </div>
  );
}

export function CalendarGlyph() {
  return (
    <svg aria-hidden="true" className={styles.scheduleGlyph} viewBox="0 0 16 16">
      <rect height="10.5" rx="1.6" width="12" x="2" y="3.2" />
      <path d="M2 6.6h12M5.2 1.8v2.6M10.8 1.8v2.6" />
    </svg>
  );
}

export function ClockGlyph() {
  return (
    <svg aria-hidden="true" className={styles.scheduleGlyph} viewBox="0 0 16 16">
      <circle cx="8" cy="8" r="5.4" />
      <path d="M8 5.2V8l2.1 1.4" />
    </svg>
  );
}

function scheduleLocked(patient: AdminPatient) {
  return patient.status === "Approved" || patient.status === "Consent pending";
}

function SurgeryDateField({ patient }: { patient: AdminPatient }) {
  const { updateSchedule } = useAdminData();
  const today = localDateIso(new Date());
  return (
    <label className={styles.listScheduleField}>
      <span className={styles.srOnly}>Surgery date for {patient.name}</span>
      <CalendarGlyph />
      <input
        aria-label={`Surgery date for ${patient.name}`}
        disabled={scheduleLocked(patient)}
        min={today}
        type="date"
        value={patient.surgeryDate}
        onChange={(event) => updateSchedule(patient.id, event.target.value, patient.surgeryTime)}
      />
    </label>
  );
}

function SurgeryTimeField({ patient }: { patient: AdminPatient }) {
  const { updateSchedule } = useAdminData();
  return (
    <label className={styles.listScheduleField}>
      <span className={styles.srOnly}>Surgery time for {patient.name}</span>
      <ClockGlyph />
      <input
        aria-label={`Surgery time for ${patient.name}`}
        disabled={scheduleLocked(patient)}
        type="time"
        value={patient.surgeryTime}
        onChange={(event) => updateSchedule(patient.id, patient.surgeryDate, event.target.value)}
      />
    </label>
  );
}

function ScheduleFields({ patient }: { patient: AdminPatient }) {
  const warning = getUnusualSurgeryDayWarning(patient);
  return (
    <div className={styles.cardSchedule}>
      <SurgeryDateField patient={patient} />
      <SurgeryTimeField patient={patient} />
      {warning && <p className={styles.listWarning} role="status">{warning}</p>}
    </div>
  );
}

function PatientActions({
  patient,
  from,
  today,
  onApprove,
}: {
  patient: AdminPatient;
  from: "dashboard" | "patients" | "approvals";
  today: string;
  onApprove: (patient: AdminPatient) => void;
}) {
  const approval = getApprovalActionState(patient, today);
  const toneClass = approval.tone === "ready"
    ? styles.approveAction
    : approval.tone === "incomplete"
      ? styles.approveIncomplete
      : approval.tone === "pending"
        ? styles.approvePending
        : styles.approveDone;
  return (
    <div className={styles.rowActions}>
      <Link className={styles.viewLink} href={`/admin/patients/${patient.id}?from=${from}`}>
        View <span aria-hidden="true">›</span>
      </Link>
      {from !== "approvals" && (
        <Link
          aria-label={`Edit ${patient.name}`}
          className={styles.iconAction}
          href={`/admin/patients/${patient.id}/edit?from=${from}`}
        >
          <span aria-hidden="true">✎</span>
          <span>Edit</span>
        </Link>
      )}
      <button
        aria-label={approval.reason ? `${approval.label} ${patient.name}. ${approval.reason}` : `${approval.label} ${patient.name}`}
        className={`${styles.iconAction} ${toneClass}`}
        disabled={approval.disabled}
        onClick={() => onApprove(patient)}
        title={approval.reason || undefined}
        type="button"
      >
        <span aria-hidden="true">✓</span>
        <span>{approval.label}</span>
      </button>
    </div>
  );
}

export function PatientDirectory({
  patients,
  from,
  emptyMessage = "No patients found.",
  showActions = false,
}: {
  patients: AdminPatient[];
  from: "dashboard" | "patients" | "approvals";
  emptyMessage?: string;
  showActions?: boolean;
}) {
  const { patients: allPatients, isDialogOpen, setDialogOpen, saveApproval } = useAdminData();
  const [approvalPatientId, setApprovalPatientId] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const today = showActions ? localDateIso(new Date()) : "";
  const approvalPatient = allPatients.find((patient) => patient.id === approvalPatientId);

  function attemptApproval(patient: AdminPatient) {
    const reason = getApprovalBlockReason(patient, today);
    if (reason) {
      setFieldError(reason);
      setSaved(false);
      return;
    }
    setFieldError("");
    setApprovalPatientId(patient.id);
    setDialogOpen(true);
  }

  async function confirmApproval() {
    if (!approvalPatient) return;
    setSaving(true);
    try {
      await saveApproval(approvalPatient.id);
      setDialogOpen(false);
      setApprovalPatientId("");
      setSaved(true);
    } catch (error) {
      setFieldError(error instanceof Error ? error.message : "Could not save the surgery approval.");
    }
    setSaving(false);
  }

  function cancelApproval() {
    if (saving) return;
    setDialogOpen(false);
    setApprovalPatientId("");
  }

  return (
    <>
      {showActions && saved && (
        <div className={styles.savedBanner} role="status">
          <span aria-hidden="true">✓</span>
          <div><strong>Saved</strong><p>Surgery approval saved. An SMS will be sent.</p></div>
        </div>
      )}
      {showActions && fieldError && (
        <p className={styles.errorBanner} role="alert">
          <span aria-hidden="true">ⓘ</span>{fieldError}
        </p>
      )}
      {patients.length === 0 ? (
        <p className={styles.emptyState}>{emptyMessage}</p>
      ) : (
        <>
      <div className={styles.tableWrap}>
        <table className={styles.patientTable}>
          <thead>
            <tr>
              <th>Name</th>
              <th>NIC</th>
              <th>Contact</th>
              <th>Hospital</th>
              <th>Status</th>
              {showActions && <th className={styles.scheduleCol}>Surgery date</th>}
              {showActions && <th className={styles.scheduleCol}>Surgery time</th>}
              <th className={styles.actionCol}>{showActions ? "Actions" : "View"}</th>
            </tr>
          </thead>
          <tbody>
            {patients.map((patient) => (
              <tr key={patient.id}>
                <td><strong>{patient.name}</strong></td>
                <td>{patient.nic}</td>
                <td>{patient.phone || "Not recorded"}</td>
                <td>{patient.hospital ?? "Hospital not configured"}</td>
                <td><StatusBadge status={patient.status} /></td>
                {showActions && (
                  <td className={styles.scheduleCol}>
                    <SurgeryDateField patient={patient} />
                    {getUnusualSurgeryDayWarning(patient) && (
                      <p className={styles.listWarning} role="status">{getUnusualSurgeryDayWarning(patient)}</p>
                    )}
                  </td>
                )}
                {showActions && (
                  <td className={styles.scheduleCol}>
                    <SurgeryTimeField patient={patient} />
                  </td>
                )}
                <td className={styles.actionCol}>
                  {showActions ? (
                    <PatientActions from={from} onApprove={attemptApproval} patient={patient} today={today} />
                  ) : (
                    <Link className={styles.viewLink} href={`/admin/patients/${patient.id}?from=${from}`}>View <span aria-hidden="true">›</span></Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={styles.patientCards}>
        {patients.map((patient) => (
          showActions ? (
            <article className={`${styles.patientCard} ${styles.patientCardActions}`} key={patient.id}>
              <strong>{patient.name}</strong>
              <span className={styles.cardNic}>NIC {patient.nic}</span>
              <span>{patient.hospital ?? "Hospital not configured"} · {patient.phone || "No contact"}</span>
              <StatusBadge status={patient.status} />
              <ScheduleFields patient={patient} />
              <PatientActions from={from} onApprove={attemptApproval} patient={patient} today={today} />
            </article>
          ) : (
            <Link
              className={styles.patientCard}
              href={`/admin/patients/${patient.id}?from=${from}`}
              key={patient.id}
            >
              <span className={styles.cardArrow} aria-hidden="true">›</span>
              <strong>{patient.name}</strong>
              <span className={styles.cardNic}>NIC {patient.nic}</span>
              <span>{patient.hospital ?? "Hospital not configured"} · {patient.phone || "No contact"}</span>
              <StatusBadge status={patient.status} />
            </Link>
          )
        ))}
      </div>
        </>
      )}
      {showActions && isDialogOpen && approvalPatient && (
        <ApprovalDialog
          date={approvalPatient.surgeryDate}
          eye={`${approvalPatient.eye} eye`}
          hospital={approvalPatient.hospital ?? "Hospital not configured"}
          name={approvalPatient.name}
          onCancel={cancelApproval}
          onConfirm={confirmApproval}
          saving={saving}
          time={approvalPatient.surgeryTime}
        />
      )}
    </>
  );
}

export function CountCard({ label, count, icon }: { label: string; count: number; icon: string }) {
  return (
    <article className={styles.countCard}>
      <span aria-hidden="true" className={styles.countIcon}>{icon}</span>
      <strong>{count}</strong>
      <span>{label}</span>
    </article>
  );
}
