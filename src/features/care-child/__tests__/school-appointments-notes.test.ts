import { appointmentReminderDue, daysUntil, parseAppointment, upcomingAppointments, type Appointment } from '../domain/appointments';
import { checkinsForDay, lastCheckin, type Checkin } from '../domain/checkins';
import { canSendDailyNote, parseDailyNote } from '../domain/daily-notes';
import { checklistFor, parseSchoolItem, type SchoolItem } from '../domain/school-items';
import type { TimetableEntry } from '../domain/timetable';

const tt: TimetableEntry[] = [
  { id: 't1', childId: 'c1', kind: 'dropOff', label: '', labelLang: 'en', daysOfWeek: [1, 2, 3, 4, 5], time: '07:15', place: '' },
  { id: 't2', childId: 'c1', kind: 'pe', label: '', labelLang: 'en', daysOfWeek: [4], time: '09:00', place: '' },
];
const items: SchoolItem[] = [
  { id: 's1', childId: 'c1', kind: 'libraryBook', text: 'Return library book', lang: 'en', dueDateKey: '2026-11-19', needsParent: false, status: 'open' },
  { id: 's2', childId: 'c1', kind: 'form', text: 'Sign excursion form', lang: 'en', dueDateKey: '2026-11-21', needsParent: true, status: 'open' },
  { id: 's3', childId: 'c1', kind: 'item', text: 'Art apron', lang: 'en', needsParent: false, status: 'done' },
  { id: 's4', childId: 'c1', kind: 'item', text: 'Water bottle', lang: 'en', needsParent: false, status: 'open' },
  { id: 's5', childId: 'c2', kind: 'item', text: 'Other kid', lang: 'en', needsParent: false, status: 'open' },
  { id: 's6', childId: 'c1', kind: 'form', text: 'Old form', lang: 'en', dueDateKey: '2026-11-10', needsParent: true, status: 'requested' },
];

describe('school items checklist (MC7)', () => {
  it('derives PE day from the timetable and lists every open item, soonest due first', () => {
    const c = checklistFor('c1', '2026-11-19', tt, items);
    expect(c.uniform).toBe('pe');
    expect(c.items.map((i) => i.id)).toEqual(['s6', 's1', 's2', 's4']);
  });
  it('uses school uniform on normal school days and nothing at weekends', () => {
    expect(checklistFor('c1', '2026-11-18', tt, []).uniform).toBe('school');
    expect(checklistFor('c1', '2026-11-22', tt, []).uniform).toBeNull();
  });
  it('validates items; forms default to needing a parent', () => {
    const r = parseSchoolItem({ childId: 'c1', kind: 'form', text: ' Consent form ', lang: 'en', dueDateKey: '2026-11-20' });
    expect(r.ok && r.value).toEqual({ childId: 'c1', kind: 'form', text: 'Consent form', lang: 'en', dueDateKey: '2026-11-20', needsParent: true });
    expect(parseSchoolItem({ childId: 'c1', kind: 'item', text: 'x', lang: 'en', dueDateKey: '20-11-2026' }).ok).toBe(false);
  });
});

describe('appointments (MC8)', () => {
  const now = new Date(2026, 10, 19, 9, 0);
  const appt = (id: string, d: number, over: Partial<Appointment> = {}): Appointment => ({
    id, childId: 'c1', kind: 'doctor', text: 'Check-up', lang: 'en', at: new Date(2026, 10, d, 10, 0).toISOString(),
    place: '', remindDaysBefore: 1, done: false, ...over,
  });
  it('lists upcoming (today onward, not done) in date order', () => {
    const list = [appt('a', 25), appt('b', 19), appt('c', 18), appt('d', 20, { done: true })];
    expect(upcomingAppointments(list, now).map((a) => a.id)).toEqual(['b', 'a']);
  });
  it('is due for a reminder from N days before until the day itself', () => {
    expect(appointmentReminderDue(appt('a', 20), now)).toBe(true);
    expect(appointmentReminderDue(appt('a', 21), now)).toBe(false);
    expect(appointmentReminderDue(appt('a', 26, { kind: 'vaccination', remindDaysBefore: 7 }), now)).toBe(true);
    expect(appointmentReminderDue(appt('a', 18), now)).toBe(false);
    expect(appointmentReminderDue(appt('a', 19, { done: true }), now)).toBe(false);
  });
  it('counts calendar days until the appointment', () => {
    expect(daysUntil(appt('a', 19), now)).toBe(0);
    expect(daysUntil(appt('a', 22), now)).toBe(3);
  });
  it('validates input', () => {
    expect(parseAppointment({ childId: 'c1', kind: 'vaccination', text: 'MMR 2nd dose', lang: 'en', dateKey: '2026-12-01', time: '09:30' }).ok).toBe(true);
    const bad = parseAppointment({ childId: 'c1', kind: 'vaccination', text: '', lang: 'en', dateKey: '2026-13-01', time: '9am' });
    expect(!bad.ok && bad.issues).toEqual(expect.arrayContaining(['text', 'dateKey', 'time']));
  });
});

describe('check-ins (MC3)', () => {
  const list: Checkin[] = [
    { id: 'k1', childId: 'c1', kind: 'droppedOff', at: new Date(2026, 10, 19, 7, 20).toISOString(), by: 'h' },
    { id: 'k2', childId: 'c1', kind: 'pickedUp', at: new Date(2026, 10, 19, 13, 35).toISOString(), by: 'h', entryId: 'e1' },
    { id: 'k3', childId: 'c1', kind: 'pickedUp', at: new Date(2026, 10, 18, 13, 35).toISOString(), by: 'h' },
  ];
  it('filters a child\'s check-ins for a day and finds the latest', () => {
    expect(checkinsForDay(list, 'c1', '2026-11-19').map((c) => c.id)).toEqual(['k1', 'k2']);
    expect(lastCheckin(list, 'c1', '2026-11-19')?.id).toBe('k2');
    expect(lastCheckin(list, 'c2', '2026-11-19')).toBeUndefined();
  });
});

describe('daily notes (MC9)', () => {
  it('respects the per-child switch', () => {
    expect(canSendDailyNote({ dailyNotesEnabled: true })).toBe(true);
    expect(canSendDailyNote({ dailyNotesEnabled: false })).toBe(false);
  });
  it('requires text or a photo', () => {
    expect(parseDailyNote({ text: ' Ate well ', lang: 'id' })).toEqual({ ok: true, value: { text: 'Ate well', lang: 'id' } });
    expect(parseDailyNote({ text: '', lang: 'id', photoUri: 'file:///p.jpg' }).ok).toBe(true);
    expect(parseDailyNote({ text: '  ', lang: 'id' }).ok).toBe(false);
  });
});
