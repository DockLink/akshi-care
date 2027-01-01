export function normalizeNic(nic: string) {
  return nic.trim().replace(/[vx]$/i, (suffix) => suffix.toUpperCase());
}

export function isValidPatientNic(nic: string) {
  return /^(?:\d{9}[VX]|\d{12})$/.test(normalizeNic(nic));
}

export function digitsOnlyPhone(phone: string) {
  return phone.replace(/\D/g, "");
}

export function isTenDigitPhone(phone: string) {
  return /^\d{10}$/.test(digitsOnlyPhone(phone));
}
