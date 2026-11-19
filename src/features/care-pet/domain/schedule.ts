import { addDaysToKey, daysBetween } from './dates';
import type { Appointment, Grooming, Medication } from './types';

export type DueState = 'overdue' | 'today' | 'soon' | 'later';

export const SOON_DAYS = 7;

export function dueState(dueKey: string, today: string, soonDays = SOON_DAYS): DueState {
  const d = daysBetween(today, dueKey);
  if (d < 0) return 'overdue';
  if (d === 0) return 'today';
  return d <= soonDays ? 'soon' : 'later';
}

/** MP4 — next grooming / bath date: last done + N weeks, or the day it was set up if never done. */
export function nextGroomingDue(g: Pick<Grooming, 'everyWeeks' | 'lastDone' | 'createdOn'>): string {
  return g.lastDone ? addDaysToKey(g.lastDone, g.everyWeeks * 7) : g.createdOn;
}

/** MP5 — mark a dose / vaccine / licence renewal done: recurring items roll forward, one-offs close. */
export function completeMedication(m: Medication, doneOn: string): Medication {
  if (m.everyDays <= 0) return { ...m, lastDone: doneOn, active: false };
  // Roll from the due date (not the done date) so a yearly licence keeps its anniversary,
  // but never leave the next due date in the past.
  let next = addDaysToKey(m.nextDue, m.everyDays);
  while (daysBetween(doneOn, next) <= 0) next = addDaysToKey(next, m.everyDays);
  return { ...m, lastDone: doneOn, nextDue: next };
}

export interface Reminder {
  readonly key: string;
  readonly kind: 'medication' | 'vaccination' | 'licence' | 'appointment' | 'grooming';
  readonly refId: string;
  readonly petId: string;
  readonly name: string;
  readonly lang?: string;
  readonly due: string;
  readonly time?: string;
  readonly state: DueState;
}

/** Everything coming due within `soonDays` (or overdue), soonest first. */
export function upcomingReminders(
  input: { medications: readonly Medication[]; appointments: readonly Appointment[]; grooming: readonly Grooming[] },
  today: string,
  soonDays = SOON_DAYS,
): Reminder[] {
  const meds: Reminder[] = input.medications
    .filter((m) => m.active)
    .map((m) => ({ key: `${m.id}:${m.nextDue}`, kind: m.kind, refId: m.id, petId: m.petId, name: m.name, lang: m.lang, due: m.nextDue, state: dueState(m.nextDue, today, soonDays) }));
  const appts: Reminder[] = input.appointments
    .filter((a) => !a.done && daysBetween(today, a.date) >= 0)
    .map((a) => ({ key: `${a.id}:${a.date}`, kind: 'appointment', refId: a.id, petId: a.petId, name: a.reason, lang: a.lang, due: a.date, time: a.time, state: dueState(a.date, today, soonDays) }));
  const grooms: Reminder[] = input.grooming.map((g) => {
    const due = nextGroomingDue(g);
    return { key: `${g.id}:${due}`, kind: 'grooming', refId: g.id, petId: g.petId, name: g.kind, due, state: dueState(due, today, soonDays) };
  });
  return [...meds, ...appts, ...grooms]
    .filter((r) => r.state !== 'later')
    .sort((a, b) => a.due.localeCompare(b.due) || (a.time ?? '').localeCompare(b.time ?? ''));
}

/** Medication / vaccination / licence reminders the family has not been alerted about yet. */
export function remindersToSend(reminders: readonly Reminder[], sentKeys: readonly string[]): Reminder[] {
  return reminders.filter((r) => r.kind !== 'grooming' && r.kind !== 'appointment' && !sentKeys.includes(r.key));
}
