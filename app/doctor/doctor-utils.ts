import type { Eye } from "./doctor-data";
import { isValidPatientNic } from "../../lib/patient-data";

export const hospitals = [
  "Durdans Hospital",
  "Golden Key",
  "Nine Wells",
  "Asiri Kandy",
  "Venus Hospital Avissawella",
];

export function isValidNic(value: string) {
  return isValidPatientNic(value);
}

export function parseLensPower(value: string) {
  const normalized = value.trim().replace(/^\+/, "");
  if (!normalized) return { empty: true, value: null } as const;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return { empty: false, value: null } as const;
  return { empty: false, value: parsed } as const;
}

export function stepLensPower(value: string, delta: number) {
  const parsed = parseLensPower(value);
  const current = parsed.value ?? 0;
  return (current + delta).toFixed(2);
}

export function clinicalNoteDetail(
  eye: Eye | null,
  lensPower: string,
  hospital: string | null,
  notes: string,
) {
  const parsedPower = Number(lensPower);
  return [
    eye ? `${eye} eye` : "",
    lensPower.trim() && Number.isFinite(parsedPower) && parsedPower !== 0
      ? `${parsedPower.toFixed(2)} D`
      : "",
    hospital ?? "",
    notes.trim(),
  ].filter(Boolean).join(" · ");
}

export function localDateIso(date: Date) {
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function addToToday(days: number, months = 0) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  if (months) {
    const originalDay = date.getDate();
    date.setDate(1);
    date.setMonth(date.getMonth() + months);
    const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    date.setDate(Math.min(originalDay, lastDay));
  } else {
    date.setDate(date.getDate() + days);
  }
  return localDateIso(date);
}
