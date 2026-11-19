import { useAlerts } from '@/core/alerts/store';
import { registerShoppingAdder, type ShoppingRequest } from '@/core/contracts/shopping';
import { registerTaskCreator, type TaskDraft } from '@/core/contracts/tasks';
import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { DEFAULT_THRESHOLDS } from '../domain/readings';
import { DEMO_ELDERLY_ID } from '../seed';
import { useCareElderly } from '../store';

const EL = DEMO_ELDERLY_ID;
const as = (who: keyof typeof DEMO_IDS) => useSession.getState().switchMember(DEMO_IDS[who]);
const s = () => useCareElderly.getState();
const alerts = () => useAlerts.getState().alerts;

let shopping: ShoppingRequest[] = [];
let tasks: TaskDraft[] = [];

beforeAll(() => initI18n('en'));
beforeEach(() => {
  setClock(() => new Date(2026, 10, 19, 14, 0));
  resetAllStores();
  shopping = [];
  tasks = [];
  registerShoppingAdder((r) => {
    shopping.push(r);
    return 'shop1';
  });
  registerTaskCreator((d) => {
    tasks.push(d);
    return 'task1';
  });
});
afterAll(() => resetClock());

describe('seed', () => {
  it('seeds Ah Ma linked to the viewer member with today relative to now()', () => {
    expect(s().profiles[0]).toMatchObject({ id: EL, memberId: DEMO_IDS.viewer });
    expect(s().doses.some((d) => d.dateKey === '2026-11-19' && d.medicationId === 'med_metformin' && d.time === '08:00')).toBe(true);
    expect(s().appointments[0].at).toBe(new Date(2026, 10, 22, 9, 30).toISOString());
  });
});

describe('permissions', () => {
  it('only employers configure profiles, medicines, thresholds, appointments and routines', () => {
    for (const who of ['helper', 'family', 'viewer'] as const) {
      as(who);
      expect(s().saveProfile({ name: 'Ah Gong', lang: 'en' })).toEqual({ ok: false, error: 'errors.denied' });
      expect(s().addMedication(EL, { name: 'X', lang: 'en', dose: '1', times: ['08:00'], food: 'any' }).ok).toBe(false);
      expect(s().setThresholds(EL, DEFAULT_THRESHOLDS).ok).toBe(false);
      expect(s().addAppointment(EL, { place: 'gp', clinicName: 'GP', lang: 'en', at: '2026-11-25T01:00:00.000Z' }).ok).toBe(false);
      expect(s().addRoutine(EL, { kind: 'walk', lang: 'en' }).ok).toBe(false);
    }
    as('coEmployer');
    expect(s().saveProfile({ name: 'Ah Gong', lang: 'zh-Hans' }).ok).toBe(true);
  });

  it('lets the helper log but not the viewer', () => {
    as('helper');
    expect(s().markGiven('med_amlodipine', '2026-11-19', '08:00').ok).toBe(true);
    as('viewer');
    expect(s().markGiven('med_metformin', '2026-11-19', '20:00')).toEqual({ ok: false, error: 'errors.denied' });
    expect(s().logMeal(EL, { kind: 'meal', text: 'Rice', lang: 'en' }).ok).toBe(false);
    expect(s().addReading(EL, { kind: 'sugar', value: 6 }).ok).toBe(false);
    expect(s().saveWellbeing(EL, { mood: 3 }).ok).toBe(false);
  });
});

describe('profiles (ME1)', () => {
  it('creates, edits and removes a profile with all its records', () => {
    const created = s().saveProfile({ name: 'Ah Gong', lang: 'en', diets: ['soft'] });
    expect(created.ok).toBe(true);
    const id = created.ok ? created.value : '';
    expect(s().saveProfile({ name: 'Ah Gong Tan', lang: 'en' }, id).ok).toBe(true);
    expect(s().profiles.find((p) => p.id === id)?.name).toBe('Ah Gong Tan');
    expect(s().saveProfile({ name: '', lang: 'en' }, id)).toEqual({ ok: false, error: 'errors.name' });
    expect(s().saveProfile({ name: 'x', lang: 'en' }, 'missing')).toEqual({ ok: false, error: 'errors.notFound' });
    s().removeProfile(EL);
    expect(s().profiles.map((p) => p.id)).toEqual([id]);
    expect(s().medications).toEqual([]);
    expect(s().readings).toEqual([]);
  });

  it('updates thresholds with validation', () => {
    expect(s().setThresholds(EL, { ...DEFAULT_THRESHOLDS, sugar: { min: 5, max: 8 } }).ok).toBe(true);
    expect(s().profiles[0].thresholds.sugar).toEqual({ min: 5, max: 8 });
    expect(s().setThresholds(EL, { ...DEFAULT_THRESHOLDS, sugar: { min: 9, max: 8 } })).toEqual({ ok: false, error: 'errors.range' });
    expect(s().setThresholds('nope', DEFAULT_THRESHOLDS).ok).toBe(false);
  });
});

describe('medicines (ME2, ME9)', () => {
  it('alerts the family once per missed dose', () => {
    expect(s().checkMissedDoses()).toBe(1);
    expect(alerts()[0]).toMatchObject({ source: 'careElderly', severity: 'warning', icon: '💊' });
    expect(alerts()[0].title).toContain('Amlodipine');
    expect(s().checkMissedDoses()).toBe(0);
    setClock(() => new Date(2026, 10, 19, 21, 30));
    expect(s().checkMissedDoses()).toBe(1);
    expect(alerts()).toHaveLength(2);
  });

  it('marks Given once, counts stock down and adds a pharmacy item when low', () => {
    as('helper');
    const before = s().medications;
    const first = s().markGiven('med_amlodipine', '2026-11-19', '08:00');
    expect(first.ok).toBe(true);
    expect(s().markGiven('med_amlodipine', '2026-11-19', '08:00')).toEqual(first);
    expect(before.find((m) => m.id === 'med_amlodipine')?.stock).toBe(8);
    const med = s().medications.find((m) => m.id === 'med_amlodipine');
    expect(med?.stock).toBe(7);
    expect(med?.restockRequestedAt).toBeDefined();
    expect(shopping).toEqual([
      { name: 'Amlodipine 5 mg', lang: 'en', quantity: '1 tablet', category: 'pharmacy', requestedBy: DEMO_IDS.helper, source: 'careElderly' },
    ]);
    expect(s().reportLow('med_amlodipine')).toEqual({ ok: false, error: 'errors.alreadyRequested' });
    expect(s().refill('med_amlodipine', 30).ok).toBe(true);
    expect(s().medications.find((m) => m.id === 'med_amlodipine')).toMatchObject({ stock: 30, restockRequestedAt: undefined });
    expect(s().refill('med_amlodipine', -1).ok).toBe(false);
    expect(s().markGiven('nope', '2026-11-19', '08:00').ok).toBe(false);
  });

  it('lets the helper report low stock by hand and undo her own dose', () => {
    as('helper');
    expect(s().reportLow('med_metformin').ok).toBe(true);
    expect(shopping).toHaveLength(1);
    expect(s().reportLow('missing').ok).toBe(false);
    const res = s().markGiven('med_metformin', '2026-11-19', '20:00');
    const id = res.ok ? res.value : '';
    expect(s().medications.find((m) => m.id === 'med_metformin')?.stock).toBe(23);
    expect(s().undoGiven(id).ok).toBe(true);
    expect(s().medications.find((m) => m.id === 'med_metformin')?.stock).toBe(24);
    expect(s().doses.some((d) => d.id === id)).toBe(false);
  });

  it('adds, edits and stops a medicine (employer)', () => {
    const res = s().addMedication(EL, { name: 'Vitamin D', lang: 'en', dose: '1 capsule', times: ['12:00'], food: 'after', stock: 30, lowAt: 5 });
    expect(res.ok).toBe(true);
    const id = res.ok ? res.value : '';
    expect(s().addMedication(EL, { name: 'X', lang: 'en', dose: '1', times: [], food: 'any' })).toEqual({ ok: false, error: 'errors.times' });
    expect(s().addMedication('nope', { name: 'X', lang: 'en', dose: '1', times: ['08:00'], food: 'any' }).ok).toBe(false);
    expect(s().updateMedication(id, { name: 'Vitamin D3', lang: 'en', dose: '1 capsule', times: ['13:00'], food: 'after' }).ok).toBe(true);
    expect(s().medications.find((m) => m.id === id)).toMatchObject({ name: 'Vitamin D3', times: ['13:00'] });
    expect(s().updateMedication('nope', { name: 'X', lang: 'en', dose: '1', times: ['08:00'], food: 'any' }).ok).toBe(false);
    s().stopMedication(id);
    expect(s().medications.find((m) => m.id === id)?.active).toBe(false);
  });
});

describe('meals (ME3), readings (ME5), wellbeing (ME7), help (ME8)', () => {
  beforeEach(() => as('helper'));

  it('returns diet warnings for a meal that breaks the rules', () => {
    expect(s().logMeal(EL, { kind: 'meal', text: 'Kueh lapis', lang: 'en' })).toEqual({ ok: true, value: ['diabetic'] });
    expect(s().meals[0]).toMatchObject({ tags: ['sugary'], warnings: ['diabetic'], loggedBy: DEMO_IDS.helper });
    expect(s().logMeal(EL, { kind: 'fluid', text: 'Water', lang: 'en' })).toEqual({ ok: false, error: 'errors.amount' });
    expect(s().logMeal('nope', { kind: 'meal', text: 'Rice', lang: 'en' }).ok).toBe(false);
  });

  it('alerts the family when a reading is out of range', () => {
    expect(s().addReading(EL, { kind: 'sugar', value: 6 })).toEqual({ ok: true, value: 'ok' });
    expect(alerts()).toHaveLength(0);
    expect(s().addReading(EL, { kind: 'bp', value: 165, value2: 95 })).toEqual({ ok: true, value: 'high' });
    expect(alerts()[0]).toMatchObject({ severity: 'warning', body: '165/95 mmHg' });
    expect(alerts()[0].title).toMatch(/Blood pressure is above/);
    expect(s().addReading(EL, { kind: 'bp', value: 120 }).ok).toBe(false);
    expect(s().addReading('nope', { kind: 'sugar', value: 6 }).ok).toBe(false);
  });

  it('merges one-tap faces into one daily check and alerts on incidents', () => {
    s().saveWellbeing(EL, { mood: 2 });
    s().saveWellbeing(EL, { sleep: 3 });
    const todays = s().wellbeing.filter((w) => w.dateKey === '2026-11-19');
    expect(todays).toHaveLength(1);
    expect(todays[0]).toMatchObject({ mood: 2, sleep: 3 });
    expect(alerts()).toHaveLength(0);
    s().saveWellbeing(EL, { incident: { kind: 'fall', note: 'Slipped in bathroom', lang: 'en' } });
    expect(alerts()[0]).toMatchObject({ severity: 'urgent', body: 'Slipped in bathroom', title: 'Ah Ma had a fall' });
    s().saveWellbeing(EL, { incident: { kind: 'dizziness', note: '', lang: 'en' } });
    expect(alerts()[0]).toMatchObject({ severity: 'warning', body: undefined });
    expect(s().saveWellbeing(EL, {})).toEqual({ ok: false, error: 'errors.wellbeing' });
    expect(s().saveWellbeing('nope', { mood: 1 }).ok).toBe(false);
  });

  it('sends an urgent alert to all family for "needs help now"', () => {
    const res = s().needsHelpNow(EL);
    expect(res.ok).toBe(true);
    expect(alerts()[0]).toMatchObject({ severity: 'urgent', source: 'careElderly', fromMemberId: DEMO_IDS.helper });
    expect(alerts()[0].title).toBe('Ah Ma needs help now (Siti)');
    expect(s().needsHelpNow('nope').ok).toBe(false);
  });
});

describe('appointments (ME6) and routines (ME4)', () => {
  it('lets employers add appointments and helpers tick the checklist', () => {
    const res = s().addAppointment(EL, { place: 'hospital', clinicName: 'CGH', lang: 'en', at: '2026-11-25T01:00:00.000Z', extraItems: ['X-ray'] });
    const id = res.ok ? res.value : '';
    expect(s().appointments.find((a) => a.id === id)?.checklist).toHaveLength(4);
    expect(s().addAppointment(EL, { place: 'gp', clinicName: 'GP', lang: 'en', at: 'soon' })).toEqual({ ok: false, error: 'errors.date' });
    expect(s().addAppointment('nope', { place: 'gp', clinicName: 'GP', lang: 'en', at: '2026-11-25T01:00:00.000Z' }).ok).toBe(false);
    as('helper');
    s().toggleChecklist(id, 'bring-nric');
    expect(s().appointments.find((a) => a.id === id)?.checklist[0].done).toBe(true);
    s().markAttended(id);
    expect(s().appointments.find((a) => a.id === id)?.attended).toBe(true);
    expect(s().removeAppointment(id).ok).toBe(false);
    as('owner');
    s().removeAppointment(id);
    expect(s().appointments.some((a) => a.id === id)).toBe(false);
    as('viewer');
    expect(s().toggleChecklist('appt_seed_1', 'bring-nric').ok).toBe(false);
    expect(s().markAttended('appt_seed_1').ok).toBe(false);
  });

  it('creates routines as daily care tasks via createTask', () => {
    const res = s().addRoutine(EL, { kind: 'physio', time: '15:00', lang: 'en', note: 'Knee bends x10', photoUri: 'file:///knee.jpg' });
    expect(res.ok).toBe(true);
    expect(tasks).toHaveLength(1);
    expect(tasks[0]).toMatchObject({
      title: 'Physio exercises for Ah Ma', icon: '🧘', repeat: { kind: 'daily' }, time: '15:00', source: 'careElderly',
      templateId: 'careElderly.physio', createdBy: DEMO_IDS.owner,
    });
    expect(tasks[0].steps).toEqual(['Follow the reference photo', 'Do the repeats the physio set', 'Stop if there is pain', 'Knee bends x10']);
    const routine = s().routines.find((r) => r.id === (res.ok ? res.value : ''));
    expect(routine).toMatchObject({ taskId: 'task1', photoUri: 'file:///knee.jpg' });
    expect(s().addRoutine(EL, { kind: 'walk', lang: 'en', time: '5pm' }).ok).toBe(false);
    expect(s().addRoutine('nope', { kind: 'walk', lang: 'en' }).ok).toBe(false);
    s().removeRoutine(routine?.id ?? '');
    expect(s().routines.some((r) => r.id === routine?.id)).toBe(false);
  });

  it('keeps the routine without taskId when the tasks feature is absent, and records done once', () => {
    registerTaskCreator(() => null);
    const res = s().addRoutine(EL, { kind: 'toileting', lang: 'en' });
    const id = res.ok ? res.value : '';
    expect(s().routines.find((r) => r.id === id)?.taskId).toBeUndefined();
    as('helper');
    s().markRoutineDone(id);
    s().markRoutineDone(id);
    expect(s().routineDone.filter((d) => d.routineId === id)).toHaveLength(1);
    as('viewer');
    expect(s().markRoutineDone(id, '2026-11-20').ok).toBe(false);
  });
});
