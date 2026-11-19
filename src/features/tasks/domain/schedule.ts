import { minutesOfDay, toMinutes } from './dates';

export interface QuietHours {
  readonly start: string;
  readonly end: string;
}

/** Is `time` (HH:mm) inside quiet hours? Handles windows that wrap past midnight (22:00–06:30). */
export function inQuietHours(time: string, quiet: QuietHours | undefined): boolean {
  if (!quiet) return false;
  const t = toMinutes(time);
  const s = toMinutes(quiet.start);
  const e = toMinutes(quiet.end);
  if (s === e) return false;
  return s < e ? t >= s && t < e : t >= s || t < e;
}

export const NUDGE_GRACE_MIN = 15;
/** Stop nudging about occurrences more than this long overdue (no flood of stale pings). */
export const NUDGE_WINDOW_MIN = 180;

export interface NudgeInput {
  readonly dateKey: string;
  readonly time?: string;
  readonly urgent: boolean;
  readonly responded: boolean;
  readonly alreadyNudged: boolean;
}

export interface NudgeContext {
  readonly now: Date;
  readonly todayKey: string;
  readonly helperOff: boolean;
  readonly quietHours?: QuietHours;
}

/** B9 + B12 — a gentle "not started" nudge only after the due time, never on rest days (unless urgent) or in quiet hours. */
export function shouldNudge(o: NudgeInput, ctx: NudgeContext): boolean {
  if (!o.time || o.responded || o.alreadyNudged || o.dateKey !== ctx.todayKey) return false;
  if (ctx.helperOff && !o.urgent) return false;
  const nowMin = minutesOfDay(ctx.now);
  const nowHm = `${String(ctx.now.getHours()).padStart(2, '0')}:${String(ctx.now.getMinutes()).padStart(2, '0')}`;
  if (inQuietHours(nowHm, ctx.quietHours)) return false;
  const late = nowMin - toMinutes(o.time);
  return late >= NUDGE_GRACE_MIN && late <= NUDGE_WINDOW_MIN;
}

/** B12 — on the helper's day off only urgent items stay visible. */
export function visibleOnDay<T extends { readonly urgent?: boolean }>(items: readonly T[], helperOff: boolean): readonly T[] {
  return helperOff ? items.filter((i) => i.urgent) : items;
}

export type LiveStatus = 'done' | 'cantDo' | 'needHelp' | 'needItem' | 'notStarted' | 'upcoming';

/** B9 — what the family sees: the helper's response, else "not started" once the due time has passed. */
export function liveStatus(
  response: LiveStatus | undefined,
  occ: { readonly dateKey: string; readonly time?: string },
  now: Date,
  todayKey: string,
): LiveStatus {
  if (response) return response;
  if (occ.dateKey < todayKey) return 'notStarted';
  if (occ.dateKey > todayKey || !occ.time) return 'upcoming';
  return minutesOfDay(now) - toMinutes(occ.time) >= NUDGE_GRACE_MIN ? 'notStarted' : 'upcoming';
}
