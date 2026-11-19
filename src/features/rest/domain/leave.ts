import { daysInclusive } from './dates';
import type { LeaveRecord, LeaveType } from './types';

const isActive = (l: LeaveRecord) => l.status === 'pending' || l.status === 'approved';

export function leaveDaysInYear(l: LeaveRecord, year: number): number {
  const start = l.from > `${year}-01-01` ? l.from : `${year}-01-01`;
  const end = l.to < `${year}-12-31` ? l.to : `${year}-12-31`;
  return daysInclusive(start, end);
}

export function leaveSummary(list: readonly LeaveRecord[], year: number): Record<LeaveType, number> {
  const total: Record<LeaveType, number> = { annual: 0, home: 0, medical: 0, unpaid: 0 };
  for (const l of list) {
    if (l.status === 'approved') total[l.type] += leaveDaysInYear(l, year);
  }
  return total;
}

/** Pending or approved leave that has not ended yet, earliest first. */
export function upcomingLeave(list: readonly LeaveRecord[], today: string): LeaveRecord[] {
  return list.filter((l) => isActive(l) && l.to >= today).sort((a, b) => a.from.localeCompare(b.from));
}

export function overlapsLeave(list: readonly LeaveRecord[], from: string, to: string, ignoreId?: string): boolean {
  return list.some((l) => l.id !== ignoreId && isActive(l) && l.from <= to && from <= l.to);
}
