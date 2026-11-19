import { addDays, toMinutes } from './dates';
import { occurrencesInRange, type Schedulable } from './recurrence';
import type { OccurrenceException } from './types';

export interface ConflictCandidate extends Schedulable {
  readonly createdBy: string;
  readonly durationMin: number;
}

export interface ConflictHint {
  readonly dateKey: string;
  readonly otherTaskId: string;
  readonly otherCreatedBy: string;
  readonly otherTime: string;
}

function overlaps(aStart: number, aDur: number, bStart: number, bDur: number): boolean {
  return aStart < bStart + bDur && bStart < aStart + aDur;
}

/**
 * B10 — timed occurrences of `candidate` that overlap a task created by someone else on the same date.
 * Same-creator overlaps are the creator's own choice, so they're not flagged. One hint per date + task.
 */
export function findConflicts(
  candidate: ConflictCandidate,
  others: readonly ConflictCandidate[],
  exceptions: readonly OccurrenceException[],
  fromDateKey: string,
  days = 14,
): ConflictHint[] {
  const time = candidate.time;
  if (!time) return [];
  const to = addDays(fromDateKey, days - 1);
  const mine = occurrencesInRange(candidate, fromDateKey, to, exceptions);
  const hints: ConflictHint[] = [];
  for (const other of others) {
    const otherTime = other.time;
    if (other.id === candidate.id || other.createdBy === candidate.createdBy || !otherTime) continue;
    const theirs = occurrencesInRange(other, fromDateKey, to, exceptions);
    for (const o of mine) {
      const clash = theirs.find(
        (x) => x.dateKey === o.dateKey && overlaps(toMinutes(time), candidate.durationMin, toMinutes(otherTime), other.durationMin),
      );
      if (clash) hints.push({ dateKey: o.dateKey, otherTaskId: other.id, otherCreatedBy: other.createdBy, otherTime });
    }
  }
  return hints.sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.otherTime.localeCompare(b.otherTime));
}
