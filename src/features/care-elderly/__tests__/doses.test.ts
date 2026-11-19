import type { DoseRecord, Medication } from '../domain/types';
import {
  MISSED_GRACE_MINUTES,
  daysOfSupply,
  doseKey,
  doseStatus,
  findMissedDoses,
  isRunningLow,
  needsRestockRequest,
  remainingAfterDose,
  scheduledDoses,
  timeOnDate,
} from '../domain/doses';

const med = (over: Partial<Medication> = {}): Medication => ({
  id: 'med1', elderlyId: 'el1', name: 'Metformin', lang: 'en', dose: '1 tablet', times: ['20:00', '08:00'],
  food: 'after', unitsPerDose: 1, active: true, ...over,
});
const given = (over: Partial<DoseRecord> = {}): DoseRecord => ({
  id: 'd1', medicationId: 'med1', elderlyId: 'el1', dateKey: '2026-11-19', time: '08:00',
  givenAt: '2026-11-19T00:05:00.000Z', givenBy: 'm_siti', ...over,
});
const at = (hh: number, mm = 0, day = 19) => new Date(2026, 10, day, hh, mm);

describe('scheduledDoses', () => {
  it('lists active medicines per time, sorted by time', () => {
    const doses = scheduledDoses([med(), med({ id: 'med2', times: ['12:00'] }), med({ id: 'off', active: false })], '2026-11-19');
    expect(doses.map((d) => `${d.medicationId}@${d.time}`)).toEqual(['med1@08:00', 'med2@12:00', 'med1@20:00']);
    expect(doses[0].key).toBe(doseKey('med1', '2026-11-19', '08:00'));
  });

  it('builds local dates from a date key and time', () => {
    expect(timeOnDate('2026-11-19', '08:30')).toEqual(at(8, 30));
  });
});

describe('doseStatus', () => {
  const dose = scheduledDoses([med()], '2026-11-19')[0];
  it('is upcoming before the time, due during the grace window, missed after it', () => {
    expect(doseStatus(dose, [], at(7, 59))).toBe('upcoming');
    expect(doseStatus(dose, [], at(8, 0))).toBe('due');
    expect(doseStatus(dose, [], at(8, MISSED_GRACE_MINUTES - 1))).toBe('due');
    expect(doseStatus(dose, [], at(8, MISSED_GRACE_MINUTES))).toBe('missed');
  });
  it('is given once recorded, whatever the time', () => {
    expect(doseStatus(dose, [given()], at(23))).toBe('given');
    expect(doseStatus(dose, [given({ dateKey: '2026-11-18' })], at(23))).toBe('missed');
  });
  it('respects a custom grace period', () => {
    expect(doseStatus(dose, [], at(8, 10), 10)).toBe('missed');
  });
});

describe('findMissedDoses', () => {
  it('returns doses whose time has passed and were not given (today and yesterday)', () => {
    const missed = findMissedDoses([med()], [given()], at(21, 30));
    expect(missed.map((d) => d.key)).toEqual([
      doseKey('med1', '2026-11-18', '08:00'),
      doseKey('med1', '2026-11-18', '20:00'),
      doseKey('med1', '2026-11-19', '20:00'),
    ]);
  });
  it('ignores doses still inside the grace window and inactive medicines', () => {
    expect(findMissedDoses([med({ times: ['21:00'] })], [given({ dateKey: '2026-11-18', time: '21:00' })], at(21, 30))).toEqual([]);
    expect(findMissedDoses([med({ active: false })], [], at(23))).toEqual([]);
  });
});

describe('stock (ME9)', () => {
  it('counts down and flags low stock once', () => {
    expect(remainingAfterDose(med({ stock: 3, unitsPerDose: 2 }))).toBe(1);
    expect(remainingAfterDose(med({ stock: 1, unitsPerDose: 2 }))).toBe(0);
    expect(remainingAfterDose(med())).toBeUndefined();
    expect(isRunningLow(med({ stock: 5, lowAt: 5 }))).toBe(true);
    expect(isRunningLow(med({ stock: 6, lowAt: 5 }))).toBe(false);
    expect(isRunningLow(med({ stock: 1 }))).toBe(false);
    expect(needsRestockRequest(med({ stock: 2, lowAt: 5 }))).toBe(true);
    expect(needsRestockRequest(med({ stock: 2, lowAt: 5, restockRequestedAt: 'x' }))).toBe(false);
  });
  it('estimates days of supply', () => {
    expect(daysOfSupply(med({ stock: 9 }))).toBe(4);
    expect(daysOfSupply(med())).toBeUndefined();
    expect(daysOfSupply(med({ stock: 9, times: [] }))).toBeUndefined();
  });
});
