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
 * The helper's status on a date. Precedence: approved leave → approved swap target → date swapped
 * away → approved plan → weekly pattern (or household weekly rest day when unset).
 */
export function resolveRestStatus(dateKey: string, s: RestState): RestStatus {
  if (isOnApprovedLeave(dateKey, s.leave)) return 'leave';
  const approved = s.proposals.filter((p) => p.status === 'approved');
  const base = (d: string) => patternStatus(d, s.pattern, s.fallbackRestDayOfWeek);

  const incoming = approved.find((p) => p.swapTo === dateKey);
  if (incoming) {
    const moved = base(incoming.date);
    return moved === 'work' ? 'restFull' : moved;
  }
  if (approved.some((p) => p.swapTo && p.date === dateKey)) return 'work';
  if (approved.some((p) => !p.swapTo && p.date === dateKey)) return 'restFull';
  return base(dateKey);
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
