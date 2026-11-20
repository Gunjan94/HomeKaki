import { dateKeyOf } from './time';
import { checkinKindFor, type TimetableEntry } from './timetable';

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

export interface CheckinSlot {
  readonly entryId: string;
  readonly kind: CheckinKind;
  readonly time: string;
  readonly place: string;
  readonly done: boolean;
}

/** MC3 — today's transport slots from the timetable, each marked done once a check-in confirms it. */
export function checkinSlots(entries: readonly TimetableEntry[], todays: readonly Checkin[]): CheckinSlot[] {
  return entries.flatMap((e) => {
    const kind = checkinKindFor(e.kind);
    if (!kind) return [];
    return [{ entryId: e.id, kind, time: e.time, place: e.place, done: todays.some((c) => c.entryId === e.id) }];
  });
}

/** The slot to act on now: the next one still ahead, else the latest one missed. */
export function nextSlot(slots: readonly CheckinSlot[], nowHm: string): CheckinSlot | undefined {
  const open = slots.filter((s) => !s.done);
  return open.find((s) => s.time >= nowHm) ?? open[open.length - 1];
}

export type DayRowStatus = 'done' | 'now' | 'upcoming' | 'checkedIn' | 'due';

export interface DayRow {
  readonly entry: TimetableEntry;
  readonly status: DayRowStatus;
  readonly checkin?: Checkin;
}

const OPEN_ENDED_MINUTES = 120;

function minutesOf(hm: string): number {
  const [h, m] = hm.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Today's timetable as the parent sees it: past entries are done, the running one is "now", and
 * transport entries stay "due" until a check-in confirms them (a pick-up is never assumed).
 */
export function dayRows(entries: readonly TimetableEntry[], todays: readonly Checkin[], nowHm: string): DayRow[] {
  const nowMin = minutesOf(nowHm);
  return entries.map((entry, i) => {
    const start = minutesOf(entry.time);
    if (checkinKindFor(entry.kind)) {
      const checkin = todays.find((c) => c.entryId === entry.id);
      if (checkin) return { entry, status: 'checkedIn', checkin };
      return { entry, status: start <= nowMin ? 'due' : 'upcoming' };
    }
    if (start > nowMin) return { entry, status: 'upcoming' };
    const next = entries[i + 1];
    const end = next ? minutesOf(next.time) : start + OPEN_ENDED_MINUTES;
    return { entry, status: end <= nowMin ? 'done' : 'now' };
  });
}
