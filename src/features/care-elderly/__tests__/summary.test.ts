import { toDateKey } from '@/core/data/clock';
import { DEFAULT_THRESHOLDS } from '../domain/readings';
import { comingUp, lastUpdate, latestReading, todaysDoses, todaysWellbeing } from '../domain/summary';
import type { Appointment, CareRoutine, DoseRecord, HealthReading, Medication, WellbeingCheck } from '../domain/types';
import { greetingKey, longDate, shortName } from '../format';

const EL = 'el_1';
const DAY = '2026-11-19';
const AT = new Date(2026, 10, 19, 14, 0);
const iso = (h: number, m = 0, day = 19) => new Date(2026, 10, day, h, m).toISOString();

const med = (over: Partial<Medication>): Medication => ({
  id: 'm1', elderlyId: EL, name: 'Metformin', lang: 'en', dose: '1 tablet', times: ['08:00'], food: 'after', unitsPerDose: 1, active: true, ...over,
});
const given = (medicationId: string, time: string, at = iso(8, 5)): DoseRecord => ({
  id: `d-${medicationId}-${time}`, medicationId, elderlyId: EL, dateKey: DAY, time, givenAt: at, givenBy: 'helper',
});
const reading = (value: number, h: number, over: Partial<HealthReading> = {}): HealthReading => ({
  id: `r${h}`, elderlyId: EL, kind: 'bp', value, value2: 80, at: iso(h), loggedBy: 'helper', ...over,
});

describe('todaysDoses', () => {
  it('counts given and missed doses for one person only', () => {
    const meds = [med({ times: ['08:00', '20:00'] }), med({ id: 'm2', name: 'Amlodipine' }), med({ id: 'm3', elderlyId: 'other' })];
    const res = todaysDoses(meds, [given('m1', '08:00')], EL, DAY, AT);
    expect(res).toMatchObject({ total: 3, given: 1, missed: 1 });
    expect(res.rows.map((r) => `${r.med.id}@${r.dose.time}:${r.status}`)).toEqual(['m1@08:00:given', 'm2@08:00:missed', 'm1@20:00:upcoming']);
    expect(res.rows[0].given?.givenAt).toBe(iso(8, 5));
  });

  it('skips doses whose medicine is gone', () => {
    expect(todaysDoses([], [], EL, DAY, AT)).toEqual({ rows: [], given: 0, missed: 0, total: 0 });
  });
});

describe('latestReading', () => {
  it('returns the newest reading, its range status and the trend oldest first', () => {
    const list = [reading(150, 12), reading(120, 9), reading(110, 10, { kind: 'sugar' }), reading(130, 11, { elderlyId: 'other' })];
    const res = latestReading(list, EL, 'bp', DEFAULT_THRESHOLDS);
    expect(res?.reading.value).toBe(150);
    expect(res?.status).toBe('high');
    expect(res?.trend).toEqual([120, 150]);
  });

  it('is undefined with no readings', () => {
    expect(latestReading([], EL, 'sugar', DEFAULT_THRESHOLDS)).toBeUndefined();
  });
});

describe('comingUp', () => {
  const routine = (id: string, time?: string): CareRoutine => ({ id, elderlyId: EL, kind: 'walk', time, lang: 'en' });
  const appt: Appointment = {
    id: 'a1', elderlyId: EL, place: 'polyclinic', clinicName: 'Tampines', lang: 'en', at: iso(9, 30, 22), checklist: [], attended: false,
  };

  it('orders open doses and routines by time, then adds the next appointment', () => {
    const doses = todaysDoses([med({ times: ['08:00', '20:00'] })], [], EL, DAY, AT);
    const list = comingUp({
      doses, routines: [routine('walk', '17:00'), routine('any'), routine('done', '10:00'), { ...routine('x', '09:00'), elderlyId: 'other' }],
      routineDone: [{ routineId: 'done', dateKey: DAY, by: 'helper' }], appointments: [appt], elderlyId: EL, dateKey: DAY, at: AT,
    });
    expect(list.map((c) => `${c.kind}:${c.key}`)).toEqual(['routine:walk', `dose:${doses.rows[1].dose.key}`, 'routine:any', 'appointment:a1']);
  });

  it('is empty when nothing is left', () => {
    const doses = todaysDoses([], [], EL, DAY, AT);
    expect(comingUp({ doses, routines: [], routineDone: [], appointments: [], elderlyId: EL, dateKey: DAY, at: AT })).toEqual([]);
  });
});

describe('todaysWellbeing and lastUpdate', () => {
  const check: WellbeingCheck = { id: 'w1', elderlyId: EL, dateKey: DAY, mood: 3, at: iso(9, 5), by: 'helper' };

  it("finds today's check", () => {
    expect(todaysWellbeing([check], EL, DAY)).toBe(check);
    expect(todaysWellbeing([check], EL, '2026-11-18')).toBeUndefined();
  });

  it('picks the latest log of today across doses, readings and wellbeing', () => {
    const input = { doses: [given('m1', '08:00')], readings: [reading(120, 11), reading(118, 13, { at: iso(13, 0, 18) })], wellbeing: [check] };
    expect(lastUpdate(input, EL, DAY, toDateKey)).toBe(iso(11));
    expect(lastUpdate(input, 'other', DAY, toDateKey)).toBeUndefined();
  });
});

describe('viewer greeting helpers', () => {
  it('chooses the greeting by hour and strips the relation from a name', () => {
    expect(greetingKey(new Date(2026, 10, 19, 8))).toBe('goodMorning');
    expect(greetingKey(new Date(2026, 10, 19, 14))).toBe('goodAfternoon');
    expect(greetingKey(new Date(2026, 10, 19, 20))).toBe('goodEvening');
    expect(shortName('Mei Ling (Mum)')).toBe('Mei Ling');
    expect(shortName(undefined)).toBe('');
  });

  it('formats a long date', () => {
    expect(longDate(AT, 'en')).toMatch(/19/);
  });
});
