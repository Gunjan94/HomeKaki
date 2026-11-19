import { addDays, dateRange, daysBetween, easterSunday, isDateKey } from '../domain/dates';

describe('date helpers', () => {
  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });

  it('counts days between keys', () => {
    expect(daysBetween('2026-11-19', '2026-12-22')).toBe(33);
    expect(daysBetween('2026-11-19', '2026-11-19')).toBe(0);
    expect(daysBetween('2026-11-20', '2026-11-19')).toBe(-1);
  });

  it('lists an inclusive range of days', () => {
    expect(dateRange('2026-12-30', '2027-01-01')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01']);
    expect(dateRange('2027-01-02', '2027-01-01')).toEqual([]);
  });

  it('validates date keys', () => {
    expect(isDateKey('2026-02-17')).toBe(true);
    expect(isDateKey('2026-02-30')).toBe(false);
    expect(isDateKey('17/02/2026')).toBe(false);
  });

  it('computes Western Easter Sunday', () => {
    expect(easterSunday(2024)).toBe('2024-03-31');
    expect(easterSunday(2025)).toBe('2025-04-20');
    expect(easterSunday(2026)).toBe('2026-04-05');
    expect(easterSunday(2027)).toBe('2027-03-28');
  });
});
