export class PatientHospitalConflictError extends Error {
  constructor(
    readonly nic: string,
    readonly existingHospital: string,
    readonly requestedHospital: string,
  ) {
    super(`NIC ${nic} already has hospital "${existingHospital}", but this form selects "${requestedHospital}". No changes were saved; select the existing hospital or resolve this conflict before retrying.`);
    this.name = "PatientHospitalConflictError";
  }
}
