import { upcomingAppointments } from './appointments';
import { doseStatus, scheduledDoses, type DoseStatus, type ScheduledDose } from './doses';
import { checkReading, type RangeStatus } from './readings';
import { isRoutineDone } from './routines';
import type {
  Appointment, CareRoutine, DoseRecord, HealthReading, Medication, ReadingKind, RoutineDone, Thresholds, WellbeingCheck,
} from './types';

export interface DoseRow {
  readonly dose: ScheduledDose;
  readonly med: Medication;
  readonly status: DoseStatus;
  readonly given?: DoseRecord;
}

export interface DoseSummary {
  readonly rows: readonly DoseRow[];
  readonly given: number;
  readonly missed: number;
  readonly total: number;
}

export function todaysDoses(
  medications: readonly Medication[], doses: readonly DoseRecord[], elderlyId: string, dateKey: string, at: Date,
): DoseSummary {
  const meds = medications.filter((m) => m.elderlyId === elderlyId);
  const rows = scheduledDoses(meds, dateKey).flatMap((dose) => {
    const med = meds.find((m) => m.id === dose.medicationId);
    if (!med) return [];
    const given = doses.find((g) => g.medicationId === dose.medicationId && g.dateKey === dose.dateKey && g.time === dose.time);
    return [{ dose, med, status: doseStatus(dose, doses, at), given }];
  });
  return {
    rows,
    given: rows.filter((r) => r.status === 'given').length,
    missed: rows.filter((r) => r.status === 'missed').length,
    total: rows.length,
  };
}

export interface LatestReading {
  readonly reading: HealthReading;
  readonly status: RangeStatus;
  /** Up to the last 8 values, oldest first, for a sparkline. */
  readonly trend: readonly number[];
}

export function latestReading(
  readings: readonly HealthReading[], elderlyId: string, kind: ReadingKind, thresholds: Thresholds,
): LatestReading | undefined {
  const series = readings
    .filter((r) => r.elderlyId === elderlyId && r.kind === kind)
    .sort((a, b) => a.at.localeCompare(b.at));
  const reading = series[series.length - 1];
  if (!reading) return undefined;
  return { reading, status: checkReading(reading, thresholds), trend: series.slice(-8).map((r) => r.value) };
}

export type ComingUp =
  | { readonly kind: 'dose'; readonly key: string; readonly time: string; readonly row: DoseRow }
  | { readonly kind: 'routine'; readonly key: string; readonly time?: string; readonly routine: CareRoutine }
  | { readonly kind: 'appointment'; readonly key: string; readonly appointment: Appointment };

/** What is still to come: doses not yet given, today's routines not done, and the next appointment. */
export function comingUp(input: {
  readonly doses: DoseSummary;
  readonly routines: readonly CareRoutine[];
  readonly routineDone: readonly RoutineDone[];
  readonly appointments: readonly Appointment[];
  readonly elderlyId: string;
  readonly dateKey: string;
  readonly at: Date;
}): ComingUp[] {
  const doses: ComingUp[] = input.doses.rows
    .filter((r) => r.status === 'upcoming' || r.status === 'due')
    .map((row) => ({ kind: 'dose', key: row.dose.key, time: row.dose.time, row }));
  const routines: ComingUp[] = input.routines
    .filter((r) => r.elderlyId === input.elderlyId && !isRoutineDone(input.routineDone, r.id, input.dateKey))
    .map((routine) => ({ kind: 'routine', key: routine.id, time: routine.time, routine }));
  const sameDay = [...doses, ...routines].sort((a, b) => timeOf(a).localeCompare(timeOf(b)));
  const next = upcomingAppointments(input.appointments, input.elderlyId, input.at)[0];
  return next ? [...sameDay, { kind: 'appointment', key: next.id, appointment: next }] : sameDay;
}

const timeOf = (c: ComingUp) => (c.kind === 'appointment' ? '99:99' : (c.time ?? '99:98'));

export function todaysWellbeing(list: readonly WellbeingCheck[], elderlyId: string, dateKey: string): WellbeingCheck | undefined {
  return list.find((w) => w.elderlyId === elderlyId && w.dateKey === dateKey);
}

/** Latest time anything was logged for this person today (dose, reading or wellbeing). */
export function lastUpdate(
  input: { readonly doses: readonly DoseRecord[]; readonly readings: readonly HealthReading[]; readonly wellbeing: readonly WellbeingCheck[] },
  elderlyId: string, dateKey: string, toKey: (d: Date) => string,
): string | undefined {
  const stamps = [
    ...input.doses.filter((d) => d.elderlyId === elderlyId).map((d) => d.givenAt),
    ...input.readings.filter((r) => r.elderlyId === elderlyId).map((r) => r.at),
    ...input.wellbeing.filter((w) => w.elderlyId === elderlyId).map((w) => w.at),
  ].filter((iso) => toKey(new Date(iso)) === dateKey);
  return stamps.sort().pop();
}
