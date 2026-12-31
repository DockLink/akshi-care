import Link from "next/link";
import { formatPatientDate, useDoctorData, type Patient } from "./doctor-data";
import styles from "./portal.module.css";

function ConsentBadge({ patient }: { patient: Patient }) {
  const received = patient.consent === "Consent received";
  return (
    <span className={`${styles.consentBadge} ${received ? "" : styles.consentPending}`}>
      {received ? "✓ " : ""}{patient.consent}
    </span>
  );
}

export default function PatientList({
  patients,
  emptyMessage = "No patients found.",
}: {
  patients: Patient[];
  emptyMessage?: string;
}) {
  const { clearSavedPatient } = useDoctorData();
  if (patients.length === 0) {
    return <p className={`${styles.card} ${styles.emptyState}`}>{emptyMessage}</p>;
  }

  return (
    <>
      <div className={`${styles.card} ${styles.tableWrap}`}>
        <table className={styles.patientTable}>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">NIC</th>
              <th scope="col">Eye</th>
              <th scope="col">Hospital</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {patients.map((patient) => (
              <tr key={patient.id}>
                <td><Link href={`/doctor/patients/${patient.id}`} onClick={clearSavedPatient}>{patient.name}</Link></td>
                <td>{patient.nic}</td>
                <td>{patient.eye ? `${patient.eye} eye` : "Not recorded"}</td>
                <td>{patient.hospital ?? "Not recorded"}</td>
                <td><ConsentBadge patient={patient} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={styles.mobilePatients}>
        {patients.map((patient) => (
          <article className={`${styles.patientCard} ${styles.card}`} key={patient.id}>
            <div className={styles.patientCardInfo}>
              <strong>{patient.name}</strong>
              <p>NIC {patient.nic}</p>
            </div>
            <Link
              aria-label={`View ${patient.name}'s record`}
              className={`${styles.button} ${styles.secondary} ${styles.patientCardAction}`}
              href={`/doctor/patients/${patient.id}`}
              onClick={clearSavedPatient}
            >
              View
            </Link>
            <div className={styles.patientCardMeta}>
              <span>{patient.eye ? `${patient.eye} eye` : "Not recorded"}</span>
              <span>{patient.hospital ?? "Not recorded"}</span>
              <span><ConsentBadge patient={patient} /></span>
              <span>{formatPatientDate(patient.createdAt.slice(0, 10))}</span>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
