import { checkinSlots, dayRows, nextSlot, type Checkin, type CheckinSlot } from '../domain/checkins';
import type { TimetableEntry } from '../domain/timetable';

const base = { childId: 'c1', label: '', labelLang: 'en', place: '', daysOfWeek: [5] };
const entries: TimetableEntry[] = [
  { ...base, id: 'bus', kind: 'schoolBus', time: '06:45', place: 'Blk 123' },
  { ...base, id: 'tuition', kind: 'tuition', time: '16:00' },
  { ...base, id: 'pick', kind: 'pickUp', time: '18:15', place: 'Tampines Hub' },
  { ...base, id: 'pe', kind: 'pe', time: '19:30' },
];
const busCheckin: Checkin = { id: 'k1', childId: 'c1', kind: 'droppedOff', at: '2026-11-20T06:50:00+08:00', by: 'h', entryId: 'bus' };

describe('checkinSlots', () => {
  it('lists only transport entries and marks the confirmed ones', () => {
    expect(checkinSlots(entries, [busCheckin])).toEqual([
      { entryId: 'bus', kind: 'droppedOff', time: '06:45', place: 'Blk 123', done: true },
      { entryId: 'pick', kind: 'pickedUp', time: '18:15', place: 'Tampines Hub', done: false },
    ]);
  });
});

describe('dayRows', () => {
  it('marks past, running and upcoming entries, and keeps a pick-up due until checked in', () => {
    const rows = dayRows(entries, [busCheckin], '18:20');
    expect(rows.map((r) => r.status)).toEqual(['checkedIn', 'done', 'due', 'upcoming']);
    expect(rows[0].checkin).toBe(busCheckin);
  });

  it('shows the running entry as now', () => {
    expect(dayRows(entries, [], '16:30').map((r) => r.status)).toEqual(['due', 'now', 'upcoming', 'upcoming']);
  });

  it('closes the last entry of the day after two hours', () => {
    expect(dayRows(entries, [], '20:00').at(-1)?.status).toBe('now');
    expect(dayRows(entries, [], '21:30').at(-1)?.status).toBe('done');
  });
});

describe('nextSlot', () => {
  const slot = (entryId: string, time: string, done = false): CheckinSlot => ({ entryId, kind: time < '12:00' ? 'droppedOff' : 'pickedUp', time, place: '', done });
  it('prefers the next slot still ahead over one already missed', () => {
    expect(nextSlot([slot('a', '06:45'), slot('b', '13:30')], '09:00')?.entryId).toBe('b');
  });
  it('falls back to the latest missed slot, and nothing when all are done', () => {
    expect(nextSlot([slot('a', '06:45'), slot('b', '13:30')], '18:00')?.entryId).toBe('b');
    expect(nextSlot([slot('a', '06:45', true)], '18:00')).toBeUndefined();
  });
});
