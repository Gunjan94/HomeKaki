import { toDateKey } from '@/core/data/clock';
import type { DoseRecord, Medication } from './types';

/** Minutes after the scheduled time before a dose not given counts as missed. */
export const MISSED_GRACE_MINUTES = 60;

export interface ScheduledDose {
  readonly key: string;
  readonly medicationId: string;
  readonly elderlyId: string;
  readonly dateKey: string;
  readonly time: string;
}

export type DoseStatus = 'given' | 'upcoming' | 'due' | 'missed';

export function doseKey(medicationId: string, dateKey: string, time: string): string {
  return `${medicationId}@${dateKey}T${time}`;
}

export function timeOnDate(dateKey: string, hhmm: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = hhmm.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm);
}

export function scheduledDoses(meds: readonly Medication[], dateKey: string): ScheduledDose[] {
  return meds
    .filter((m) => m.active)
    .flatMap((m) =>
      m.times
        .filter((time) => !m.startedAt || timeOnDate(dateKey, time).getTime() >= new Date(m.startedAt).getTime())
        .map((time) => ({ key: doseKey(m.id, dateKey, time), medicationId: m.id, elderlyId: m.elderlyId, dateKey, time })),
    )
    .sort((a, b) => a.time.localeCompare(b.time));
}

export function findGiven(dose: ScheduledDose, given: readonly DoseRecord[]): DoseRecord | undefined {
  return given.find((g) => g.medicationId === dose.medicationId && g.dateKey === dose.dateKey && g.time === dose.time);
}

export function doseStatus(dose: ScheduledDose, given: readonly DoseRecord[], at: Date, graceMinutes = MISSED_GRACE_MINUTES): DoseStatus {
  if (findGiven(dose, given)) return 'given';
  const due = timeOnDate(dose.dateKey, dose.time).getTime();
  const t = at.getTime();
  if (t < due) return 'upcoming';
  return t < due + graceMinutes * 60_000 ? 'due' : 'missed';
}

/** Missed doses for yesterday and today (yesterday covers late-evening doses checked after midnight). */
export function findMissedDoses(
  meds: readonly Medication[],
  given: readonly DoseRecord[],
  at: Date,
  graceMinutes = MISSED_GRACE_MINUTES,
): ScheduledDose[] {
  const yesterday = new Date(at.getFullYear(), at.getMonth(), at.getDate() - 1);
  return [toDateKey(yesterday), toDateKey(at)]
    .flatMap((day) => scheduledDoses(meds, day))
    .filter((d) => doseStatus(d, given, at, graceMinutes) === 'missed');
}

export function remainingAfterDose(med: Medication): number | undefined {
  return med.stock === undefined ? undefined : Math.max(0, med.stock - med.unitsPerDose);
}

export function isRunningLow(med: Medication): boolean {
  return med.stock !== undefined && med.lowAt !== undefined && med.stock <= med.lowAt;
}

export function needsRestockRequest(med: Medication): boolean {
  return isRunningLow(med) && !med.restockRequestedAt;
}

export function daysOfSupply(med: Medication): number | undefined {
  const perDay = med.unitsPerDose * med.times.length;
  if (med.stock === undefined || perDay === 0) return undefined;
  return Math.floor(med.stock / perDay);
}
