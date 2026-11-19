import { toDateKey } from '@/core/data/clock';

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isTime(s: string): boolean {
  return HHMM.test(s);
}

export function hhmm(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** 0 = Sunday … 6 = Saturday, matching TaskRepeat.daysOfWeek. */
export function dayOfWeek(key: string): number {
  return fromDateKey(key).getDay();
}

export function addDaysKey(key: string, days: number): string {
  const d = fromDateKey(key);
  return toDateKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + days));
}

export function dateKeyOf(iso: string): string {
  return toDateKey(new Date(iso));
}

export function uniqueSortedDays(days: readonly number[]): number[] {
  return [...new Set(days)].sort((a, b) => a - b);
}
