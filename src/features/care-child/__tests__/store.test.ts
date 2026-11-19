import { useAlerts } from '@/core/alerts/store';
import { registerTaskCreator, type TaskDraft } from '@/core/contracts/tasks';
import { resetClock, setClock, todayKey } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import { dailyTotals } from '../domain/baby-log';
import { dateKeyOf } from '../domain/time';
import { SEED_CHILD_IDS } from '../seed';
import { useCareChild, type Actor } from '../store';

const owner: Actor = { id: DEMO_IDS.owner, role: 'owner' };
const helper: Actor = { id: DEMO_IDS.helper, role: 'helper' };
const viewer: Actor = { id: DEMO_IDS.viewer, role: 'viewer' };
const labels = { lang: 'en', kindLabel: (k: string) => k };
const { chloe, lucas } = SEED_CHILD_IDS;
const s = () => useCareChild.getState();

beforeAll(() => initI18n('en'));
beforeEach(() => {
  setClock(() => new Date(2026, 10, 19, 13, 40));
  resetAllStores();
});
afterAll(() => {
  resetClock();
  registerTaskCreator(() => null);
});

describe('seed', () => {
  it('is relative to now and consistent with the demo household', () => {
    expect(s().children.map((c) => c.name)).toEqual(['Chloe', 'Lucas']);
    expect(s().babyLogs.every((l) => l.by === DEMO_IDS.helper && dateKeyOf(l.at) === '2026-11-19')).toBe(true);
    expect(dailyTotals(s().babyLogs, lucas, todayKey(), new Date()).feeds).toBe(2);
    expect(s().appointments.every((a) => a.at > new Date(2026, 10, 19).toISOString())).toBe(true);
  });
});

describe('profiles & permissions (MC1)', () => {
  it('lets employers add and edit a child, rejects invalid input', () => {
    const r = s().saveChild({ name: 'Mia', dateOfBirth: '2022-05-01', pickupAllowList: [{ name: 'Mei Ling', relationship: 'Mum', phone: '91234567' }] }, owner);
    expect(r.ok).toBe(true);
    const id = r.ok ? r.id : '';
    const before = s().children;
    expect(s().saveChild({ name: 'Mia Tan', dateOfBirth: '2022-05-01' }, owner, id).ok).toBe(true);
    expect(s().children).not.toBe(before);
    expect(s().children.find((c) => c.id === id)?.name).toBe('Mia Tan');
    expect(s().saveChild({ name: '', dateOfBirth: 'x' }, owner)).toEqual({ ok: false, issues: ['name', 'dateOfBirth'] });
    expect(s().saveChild({ name: 'X', dateOfBirth: '2022-05-01' }, owner, 'nope')).toEqual({ ok: false, issues: ['notFound'] });
  });

  it('stops helpers and viewers from configuring profiles or the pick-up list', () => {
    expect(s().saveChild({ name: 'Mia', dateOfBirth: '2022-05-01' }, helper)).toEqual({ ok: false, issues: ['forbidden'] });
    expect(s().setDailyNotesEnabled(chloe, false, helper).ok).toBe(false);
    expect(s().removeChild(chloe, viewer).ok).toBe(false);
    expect(s().children).toHaveLength(2);
  });

  it('removes a child and their plans', () => {
    s().removeChild(chloe, owner);
    expect(s().children.map((c) => c.id)).toEqual([lucas]);
    expect(s().timetable.some((e) => e.childId === chloe)).toBe(false);
  });
});

describe('timetable → tasks (MC2)', () => {
  it('creates weekly tasks through the tasks contract when an entry is added', () => {
    const drafts: TaskDraft[] = [];
    registerTaskCreator((d) => { drafts.push(d); return `task_${drafts.length}`; });
    const r = s().addTimetableEntry({ childId: chloe, kind: 'enrichment', label: 'Piano', daysOfWeek: [5], time: '17:00' }, owner, labels);
    expect(r.ok).toBe(true);
    expect(drafts).toHaveLength(1);
    expect(drafts[0]).toMatchObject({ title: 'Chloe: Piano', repeat: { kind: 'weekly', daysOfWeek: [5] }, time: '17:00', source: 'careChild', createdBy: owner.id });
    expect(Object.values(s().timetableTaskIds)).toEqual(['task_1']);
  });

  it('creates tasks for existing entries once (idempotent)', () => {
    let n = 0;
    registerTaskCreator(() => `t${++n}`);
    expect(s().createMissingTasks(chloe, owner, labels)).toBe(3);
    expect(s().createMissingTasks(chloe, owner, labels)).toBe(0);
    expect(s().createMissingTasks(chloe, helper, labels)).toBe(0);
  });

  it('validates entries and gates by role', () => {
    expect(s().addTimetableEntry({ childId: chloe, kind: 'cca', daysOfWeek: [], time: '10:00' }, owner, labels).ok).toBe(false);
    expect(s().addTimetableEntry({ childId: chloe, kind: 'cca', daysOfWeek: [1], time: '10:00' }, helper, labels).ok).toBe(false);
    expect(s().addTimetableEntry({ childId: 'ghost', kind: 'cca', daysOfWeek: [1], time: '10:00' }, owner, labels).ok).toBe(false);
    s().removeTimetableEntry('tt_bus', owner);
    expect(s().timetable.some((e) => e.id === 'tt_bus')).toBe(false);
  });
});

describe('check-in (MC3)', () => {
  it('records the helper check-in and notifies family with the time', () => {
    const r = s().checkIn(chloe, 'pickedUp', helper, { entryId: 'tt_pickup' });
    expect(r.ok).toBe(true);
    expect(s().checkins[0]).toMatchObject({ childId: chloe, kind: 'pickedUp', by: helper.id, entryId: 'tt_pickup' });
    const alert = useAlerts.getState().alerts[0];
    expect(alert).toMatchObject({ source: 'careChild', title: 'Chloe picked up at 13:40', fromMemberId: helper.id });
  });

  it('refuses a collector not on the allow-list and viewers', () => {
    expect(s().checkIn(chloe, 'pickedUp', helper, { collectedBy: 'Stranger' })).toEqual({ ok: false, issues: ['notAuthorized'] });
    expect(s().checkIn(chloe, 'pickedUp', helper, { collectedBy: 'Grace Tan' }).ok).toBe(true);
    expect(useAlerts.getState().alerts[0].body).toBe('Grace Tan');
    expect(s().checkIn(chloe, 'droppedOff', viewer).ok).toBe(false);
    expect(s().checkIn('ghost', 'droppedOff', helper).ok).toBe(false);
  });
});

describe('meals, routines, school items, appointments (MC4/5/7/8)', () => {
  it('lets the helper plan meals and tick school items, and asks parents for forms', () => {
    expect(s().addMeal({ childId: chloe, slot: 'dinner', daysOfWeek: [1], text: 'Satay', lang: 'en' }, helper).ok).toBe(true);
    expect(s().addMeal({ childId: chloe, slot: 'dinner', daysOfWeek: [1], text: '', lang: 'en' }, helper).ok).toBe(false);
    const mealId = s().meals.at(-1)!.id;
    s().removeMeal(mealId, helper);
    expect(s().meals.some((m) => m.id === mealId)).toBe(false);

    const item = s().addSchoolItem({ childId: chloe, kind: 'form', text: 'PSLE briefing reply slip', lang: 'en' }, helper);
    expect(item.ok).toBe(true);
    const id = item.ok ? item.id : '';
    expect(s().askParent(id, helper).ok).toBe(true);
    expect(s().schoolItems.find((i) => i.id === id)?.status).toBe('requested');
    expect(useAlerts.getState().alerts[0]).toMatchObject({ title: 'Chloe: a parent is needed', body: 'PSLE briefing reply slip', severity: 'warning' });
    s().setSchoolItemDone(id, owner);
    expect(s().schoolItems.find((i) => i.id === id)?.status).toBe('done');
    expect(s().askParent('nope', helper).ok).toBe(false);
  });

  it('only employers configure routines and appointments', () => {
    const routine = { childId: lucas, kind: 'screenTime', time: '18:00', daysOfWeek: [6], minutes: 20 };
    expect(s().addRoutine(routine, helper).ok).toBe(false);
    const r = s().addRoutine(routine, owner);
    expect(r.ok).toBe(true);
    s().removeRoutine(r.ok ? r.id : '', owner);
    expect(s().routines).toHaveLength(6);

    const appt = { childId: lucas, kind: 'doctor', text: 'Cough', lang: 'en', dateKey: '2026-11-20', time: '09:00' };
    expect(s().addAppointment(appt, helper).ok).toBe(false);
    const a = s().addAppointment(appt, owner);
    expect(a.ok).toBe(true);
    s().markAppointmentDone(a.ok ? a.id : '', helper);
    expect(s().appointments.find((x) => a.ok && x.id === a.id)?.done).toBe(true);
  });
});

describe('baby log (MC6)', () => {
  it('logs one-tap entries and toggles naps', () => {
    expect(s().logBaby(lucas, { kind: 'feed', ml: 90 }, helper).ok).toBe(true);
    expect(s().logBaby(lucas, { kind: 'nap' }, helper).ok).toBe(true);
    expect(s().logBaby(lucas, { kind: 'nap' }, helper)).toEqual({ ok: false, issues: ['napInProgress'] });
    setClock(() => new Date(2026, 10, 19, 14, 40));
    expect(s().endNap(lucas, helper).ok).toBe(true);
    expect(s().endNap(lucas, helper).ok).toBe(false);
    const t = dailyTotals(s().babyLogs, lucas, '2026-11-19', new Date(2026, 10, 19, 15));
    expect(t.feeds).toBe(3);
    expect(t.napMinutes).toBe(45 + 60);
    expect(s().logBaby(lucas, { kind: 'feed', ml: 900 }, helper).ok).toBe(false);
    expect(s().logBaby(lucas, { kind: 'feed', ml: 90 }, viewer).ok).toBe(false);
  });

  it('alerts family on a fever', () => {
    s().logBaby(lucas, { kind: 'temperature', celsius: 38.5 }, helper);
    expect(useAlerts.getState().alerts[0]).toMatchObject({ title: 'Lucas has a temperature of 38.5°C', severity: 'warning' });
  });
});

describe('daily notes (MC9)', () => {
  it('sends a note to parents when enabled', () => {
    expect(s().sendDailyNote(chloe, { text: 'Ate well, finished homework', lang: 'en' }, helper).ok).toBe(true);
    expect(s().dailyNotes[0]).toMatchObject({ childId: chloe, text: 'Ate well, finished homework', dateKey: '2026-11-19' });
    expect(useAlerts.getState().alerts[0]).toMatchObject({ title: 'Daily note about Chloe', body: 'Ate well, finished homework' });
  });

  it('respects the parent switch', () => {
    const alertsBefore = useAlerts.getState().alerts.length;
    expect(s().sendDailyNote(lucas, { text: 'Slept well', lang: 'en' }, helper)).toEqual({ ok: false, issues: ['disabled'] });
    s().setDailyNotesEnabled(chloe, false, owner);
    expect(s().sendDailyNote(chloe, { text: 'x', lang: 'en' }, helper).ok).toBe(false);
    expect(useAlerts.getState().alerts).toHaveLength(alertsBefore);
    s().setDailyNotesEnabled(lucas, true, owner);
    expect(s().sendDailyNote(lucas, { text: ' ', lang: 'en' }, helper).ok).toBe(false);
  });
});
