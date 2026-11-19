import { todayKey } from '@/core/data/clock';

import { addDays, dateRange, dayOfMonth, dayOfWeek, daysInMonth } from './dates';
import { occurrenceKey, type Occurrence, type OccurrenceException, type TaskRepeat } from './types';

export interface Schedulable {
  readonly id: string;
  readonly repeat: TaskRepeat;
  readonly startDateKey: string;
  readonly time?: string;
}

/**
 * Does the repeat rule produce an occurrence on `dateKey`?
 * Monthly rules on days a month doesn't have (e.g. 31st) fall on that month's last day.
 */
export function occursOn(repeat: TaskRepeat, dateKey: string, startDateKey: string): boolean {
  if (repeat.kind === 'once') return repeat.dateKey === dateKey;
  if (dateKey < startDateKey) return false;
  switch (repeat.kind) {
    case 'daily':
      return true;
    case 'weekdays': {
      const dow = dayOfWeek(dateKey);
      return dow >= 1 && dow <= 5;
    }
    case 'weekly':
      return repeat.daysOfWeek.includes(dayOfWeek(dateKey));
    case 'monthly': {
      const dom = dayOfMonth(dateKey);
      return dom === Math.min(repeat.dayOfMonth, daysInMonth(dateKey));
    }
  }
}

function exceptionMap(exceptions: readonly OccurrenceException[], taskId: string): Map<string, OccurrenceException> {
  const map = new Map<string, OccurrenceException>();
  for (const e of exceptions) if (e.taskId === taskId) map.set(e.originalDateKey, e);
  return map;
}

/** All occurrences of a task whose (possibly rescheduled) date falls within [from, to], sorted by date. */
export function occurrencesInRange(
  task: Schedulable,
  from: string,
  to: string,
  exceptions: readonly OccurrenceException[] = [],
): Occurrence[] {
  const ex = exceptionMap(exceptions, task.id);
  const make = (originalDateKey: string, dateKey: string): Occurrence => ({
    key: occurrenceKey(task.id, originalDateKey),
    taskId: task.id,
    originalDateKey,
    dateKey,
    time: task.time,
    moved: dateKey !== originalDateKey,
  });
  const out: Occurrence[] = [];
  for (const d of dateRange(from, to)) {
    if (!occursOn(task.repeat, d, task.startDateKey)) continue;
    const e = ex.get(d);
    if (!e) out.push(make(d, d));
  }
  for (const e of ex.values()) {
    if (e.kind !== 'move' || e.toDateKey < from || e.toDateKey > to) continue;
    if (occursOn(task.repeat, e.originalDateKey, task.startDateKey)) out.push(make(e.originalDateKey, e.toDateKey));
  }
  return out.sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.originalDateKey.localeCompare(b.originalDateKey));
}

export function occurrencesOnDate(tasks: readonly Schedulable[], dateKey: string, exceptions: readonly OccurrenceException[] = []): Occurrence[] {
  return tasks.flatMap((t) => occurrencesInRange(t, dateKey, dateKey, exceptions));
}

/** The 7 date keys of the week view starting at `start`. */
export function weekKeys(start: string): string[] {
  return dateRange(start, addDays(start, 6));
}

/**
 * Apply a reschedule to the exception list (immutably). Moving back to the original date clears the exception.
 * Returns null when the date isn't a real occurrence of the task.
 */
export function rescheduleOccurrence(
  task: Schedulable,
  exceptions: readonly OccurrenceException[],
  originalDateKey: string,
  toDateKey: string,
): OccurrenceException[] | null {
  if (!occursOn(task.repeat, originalDateKey, task.startDateKey)) return null;
  const rest = exceptions.filter((e) => !(e.taskId === task.id && e.originalDateKey === originalDateKey));
  if (toDateKey === originalDateKey) return rest;
  return [...rest, { taskId: task.id, originalDateKey, kind: 'move', toDateKey }];
}

export function skipOccurrence(
  task: Schedulable,
  exceptions: readonly OccurrenceException[],
  originalDateKey: string,
): OccurrenceException[] | null {
  if (!occursOn(task.repeat, originalDateKey, task.startDateKey)) return null;
  const rest = exceptions.filter((e) => !(e.taskId === task.id && e.originalDateKey === originalDateKey));
  return [...rest, { taskId: task.id, originalDateKey, kind: 'skip' }];
}

/** Occurrences from today (clock-aware) for the next `days` days. */
export function upcomingOccurrences(task: Schedulable, days: number, exceptions: readonly OccurrenceException[] = []): Occurrence[] {
  const from = todayKey();
  return occurrencesInRange(task, from, addDays(from, days - 1), exceptions);
}

/** The date an occurrence actually falls on after moves, or null when it was skipped or never existed. */
export function occurrenceDate(task: Schedulable, originalDateKey: string, exceptions: readonly OccurrenceException[] = []): string | null {
  if (!occursOn(task.repeat, originalDateKey, task.startDateKey)) return null;
  const e = exceptions.find((x) => x.taskId === task.id && x.originalDateKey === originalDateKey);
  if (!e) return originalDateKey;
  return e.kind === 'move' ? e.toDateKey : null;
}

const LOOKAHEAD_DAYS = 400;

/** The next occurrence from today (clock-aware) within about a year, for links that need a real date. */
export function nextOccurrence(task: Schedulable, exceptions: readonly OccurrenceException[] = []): Occurrence | null {
  return upcomingOccurrences(task, LOOKAHEAD_DAYS, exceptions)[0] ?? null;
}
