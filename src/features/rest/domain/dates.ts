const KEY = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

// UTC arithmetic keeps date keys stable regardless of the device timezone.
function toUtc(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUtc(ms: number): string {
  const d = new Date(ms);
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${d.getUTCFullYear()}-${m}-${day}`;
}

export function isValidDateKey(value: string): boolean {
  const match = KEY.exec(value);
  if (!match) return false;
  return fromUtc(toUtc(value)) === value;
}

export function addDays(dateKey: string, days: number): string {
  return fromUtc(toUtc(dateKey) + days * DAY_MS);
}

export function dayOfWeek(dateKey: string): number {
  return new Date(toUtc(dateKey)).getUTCDay();
}

export function daysInclusive(from: string, to: string): number {
  return Math.max(0, Math.round((toUtc(to) - toUtc(from)) / DAY_MS) + 1);
}

export function eachDateKey(from: string, to: string): string[] {
  return Array.from({ length: daysInclusive(from, to) }, (_, i) => addDays(from, i));
}

export function monthDateKeys(year: number, month: number): string[] {
  const first = `${year}-${String(month).padStart(2, '0')}-01`;
  const last = fromUtc(Date.UTC(year, month, 0));
  return eachDateKey(first, last);
}

export function nextDayOfWeek(after: string, dow: number): string {
  const diff = (dow - dayOfWeek(after) + 7) % 7 || 7;
  return addDays(after, diff);
}
