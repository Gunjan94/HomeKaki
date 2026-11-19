import { dailyTotals, FEVER_C, openNap, parseBabyEntry, type BabyLog } from '../domain/baby-log';

const at = (h: number, m = 0, d = 19) => new Date(2026, 10, d, h, m).toISOString();
const logs: BabyLog[] = [
  { id: '1', childId: 'b', by: 'h', at: at(6), kind: 'feed', ml: 120 },
  { id: '2', childId: 'b', by: 'h', at: at(9, 30), kind: 'feed', ml: 90 },
  { id: '3', childId: 'b', by: 'h', at: at(7), kind: 'diaper', wet: true, dirty: false },
  { id: '4', childId: 'b', by: 'h', at: at(10), kind: 'diaper', wet: true, dirty: true },
  { id: '5', childId: 'b', by: 'h', at: at(10, 15), kind: 'nap', endAt: at(11, 45) },
  { id: '6', childId: 'b', by: 'h', at: at(13), kind: 'nap' },
  { id: '7', childId: 'b', by: 'h', at: at(12), kind: 'temperature', celsius: 37.2 },
  { id: '8', childId: 'b', by: 'h', at: at(12, 30), kind: 'temperature', celsius: 38.4 },
  { id: '9', childId: 'b', by: 'h', at: at(20, 0, 18), kind: 'feed', ml: 150 },
  { id: '10', childId: 'other', by: 'h', at: at(8), kind: 'feed', ml: 60 },
];

describe('baby log totals (MC6)', () => {
  it('sums feeds, diapers, nap minutes and temperature for one child on one day', () => {
    expect(dailyTotals(logs, 'b', '2026-11-19', new Date(2026, 10, 19, 13, 30))).toEqual({
      feeds: 2, feedMl: 210, wet: 2, dirty: 1, naps: 2, napMinutes: 120, maxTemperature: 38.4, fever: true,
    });
  });
  it('returns zeros for an empty day', () => {
    expect(dailyTotals(logs, 'b', '2026-11-17', new Date(2026, 10, 19))).toEqual({
      feeds: 0, feedMl: 0, wet: 0, dirty: 0, naps: 0, napMinutes: 0, maxTemperature: undefined, fever: false,
    });
  });
  it('flags fever at or above the threshold', () => {
    expect(FEVER_C).toBe(38);
  });
  it('finds the nap still in progress', () => {
    expect(openNap(logs, 'b')?.id).toBe('6');
    expect(openNap(logs, 'other')).toBeUndefined();
  });
});

describe('parseBabyEntry', () => {
  it('validates ml, diaper and temperature ranges', () => {
    expect(parseBabyEntry({ kind: 'feed', ml: 120 }).ok).toBe(true);
    expect(parseBabyEntry({ kind: 'feed', ml: 0 }).ok).toBe(false);
    expect(parseBabyEntry({ kind: 'diaper', wet: false, dirty: false }).ok).toBe(false);
    expect(parseBabyEntry({ kind: 'diaper', wet: true, dirty: false }).ok).toBe(true);
    expect(parseBabyEntry({ kind: 'temperature', celsius: 45 }).ok).toBe(false);
    expect(parseBabyEntry({ kind: 'temperature', celsius: 37.5 }).ok).toBe(true);
    expect(parseBabyEntry({ kind: 'nap' }).ok).toBe(true);
  });
});
