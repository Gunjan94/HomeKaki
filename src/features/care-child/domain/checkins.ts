import { dateKeyOf } from './time';

export type CheckinKind = 'pickedUp' | 'droppedOff';

export interface Checkin {
  readonly id: string;
  readonly childId: string;
  readonly kind: CheckinKind;
  readonly at: string;
  readonly by: string; // member id
  readonly entryId?: string; // timetable entry this confirms
  readonly collectedBy?: string; // allow-list name when someone else did the pick-up
}

export function checkinsForDay(list: readonly Checkin[], childId: string, dateKey: string): Checkin[] {
  return list.filter((c) => c.childId === childId && dateKeyOf(c.at) === dateKey).sort((a, b) => a.at.localeCompare(b.at));
}

export function lastCheckin(list: readonly Checkin[], childId: string, dateKey: string): Checkin | undefined {
  return checkinsForDay(list, childId, dateKey).at(-1);
}
