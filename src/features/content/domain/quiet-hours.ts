export interface QuietHours {
  readonly start: string;
  readonly end: string;
}

const HM = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseHm(hm: string): number | null {
  const m = HM.exec(hm);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

const minutesOf = (d: Date) => d.getHours() * 60 + d.getMinutes();

export function isInQuietHours(d: Date, quiet: QuietHours | undefined): boolean {
  if (!quiet) return false;
  const start = parseHm(quiet.start);
  const end = parseHm(quiet.end);
  if (start === null || end === null || start === end) return false;
  const m = minutesOf(d);
  return start < end ? m >= start && m < end : m >= start || m < end;
}

/** First moment at or after `d` that is outside quiet hours. */
export function quietHoursEnd(d: Date, quiet: QuietHours | undefined): Date {
  if (!quiet || !isInQuietHours(d, quiet)) return d;
  const end = parseHm(quiet.end) as number;
  const out = new Date(d);
  out.setHours(Math.floor(end / 60), end % 60, 0, 0);
  if (out <= d) out.setDate(out.getDate() + 1);
  return out;
}

export function atTime(day: Date, hm: string): Date | null {
  const minutes = parseHm(hm);
  if (minutes === null) return null;
  const out = new Date(day);
  out.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return out;
}
