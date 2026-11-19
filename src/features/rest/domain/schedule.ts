import { weeklyRestStatus } from '@/core/contracts/rest';
import { addDays, dayOfWeek, monthDateKeys } from './dates';
import type { LeaveRecord, RestPattern, RestProposal, RestStatus } from './types';

export interface RestState {
  readonly pattern: RestPattern | null;
  readonly proposals: readonly RestProposal[];
  readonly leave: readonly LeaveRecord[];
  /** household.restDayOfWeek — used when no pattern is configured. */
  readonly fallbackRestDayOfWeek?: number;
}

export interface RestDay {
  readonly dateKey: string;
  readonly status: RestStatus;
}

export function patternStatus(dateKey: string, pattern: RestPattern | null, fallbackRestDayOfWeek?: number): RestStatus {
  if (!pattern) return weeklyRestStatus(dateKey, fallbackRestDayOfWeek);
  const dow = dayOfWeek(dateKey);
  if (pattern.kind === 'full') return dow === pattern.dayOfWeek ? 'restFull' : 'work';
  const half = pattern.halves.find((h) => h.dayOfWeek === dow);
  if (!half) return 'work';
  return half.part === 'am' ? 'restHalfAm' : 'restHalfPm';
}

export function isOnApprovedLeave(dateKey: string, leave: readonly LeaveRecord[]): boolean {
  return leave.some((l) => l.status === 'approved' && l.from <= dateKey && dateKey <= l.to);
}

/**
 * The helper's status on a date. Precedence: approved leave → date swapped away → approved swap
 * target (following chained swaps back to where the rest day started) → approved plan → weekly
 * pattern (or household weekly rest day when unset).
 *
 * A swap whose chain of origins leads back to the same date (A→B then B→A) cancels one swap away
 * from that date, so swapping a rest day back restores it instead of losing it.
 */
export function resolveRestStatus(dateKey: string, s: RestState): RestStatus {
  if (isOnApprovedLeave(dateKey, s.leave)) return 'leave';
  const approved = s.proposals.filter((p) => p.status === 'approved');
  const swaps = approved.filter((p) => p.swapTo);

  // Does the chain of swaps arriving at `from` start at `target`? (cycle-safe)
  const leadsBackTo = (from: string, target: string, used: ReadonlySet<string>): boolean => {
    if (from === target) return true;
    const incoming = swaps.find((p) => p.swapTo === from && !used.has(p.id));
    return incoming ? leadsBackTo(incoming.date, target, new Set([...used, incoming.id])) : false;
  };
  const returning = swaps.filter((p) => p.swapTo === dateKey && leadsBackTo(p.date, dateKey, new Set([p.id])));
  const awayCount = swaps.filter((p) => p.date === dateKey).length;
  if (awayCount > returning.length) return 'work';
  const skip: ReadonlySet<string> = new Set(returning.map((p) => p.id));

  const own = (d: string): RestStatus =>
    approved.some((p) => !p.swapTo && p.date === d) ? 'restFull' : patternStatus(d, s.pattern, s.fallbackRestDayOfWeek);

  // A swap from a day that was itself a swap target carries that earlier rest day on (A→B then B→C).
  const carried = (d: string, used: ReadonlySet<string>): RestStatus | null => {
    const incoming = swaps.find((p) => p.swapTo === d && !used.has(p.id));
    if (!incoming) return null;
    const origin = carried(incoming.date, new Set([...used, incoming.id])) ?? own(incoming.date);
    return origin === 'work' ? 'restFull' : origin;
  };
  return carried(dateKey, skip) ?? own(dateKey);
}

export function monthRestDays(year: number, month: number, s: RestState): RestDay[] {
  return monthDateKeys(year, month)
    .map((dateKey) => ({ dateKey, status: resolveRestStatus(dateKey, s) }))
    .filter((d) => d.status !== 'work');
}

function scan(from: string, count: number, horizon: number, keep: (status: RestStatus) => boolean, s: RestState): string[] {
  const out: string[] = [];
  for (let i = 0; i < horizon && out.length < count; i++) {
    const d = addDays(from, i);
    if (keep(resolveRestStatus(d, s))) out.push(d);
  }
  return out;
}

/** Rest days (full or half, not leave) from `from` inclusive. */
export function upcomingRestDates(from: string, s: RestState, count: number, horizon = 60): string[] {
  return scan(from, count, horizon, (st) => st !== 'work' && st !== 'leave', s);
}

/** Work days strictly after `after`. */
export function upcomingWorkDates(after: string, s: RestState, count: number, horizon = 60): string[] {
  return scan(addDays(after, 1), count, horizon, (st) => st === 'work', s);
}
