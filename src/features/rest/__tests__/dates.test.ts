import { addDays, dayOfWeek, daysInclusive, eachDateKey, isValidDateKey, monthDateKeys, nextDayOfWeek } from '../domain/dates';

describe('rest dates', () => {
  it('validates YYYY-MM-DD keys including real calendar days', () => {
    expect(isValidDateKey('2026-11-22')).toBe(true);
    expect(isValidDateKey('2028-02-29')).toBe(true);
    expect(isValidDateKey('2026-02-29')).toBe(false);
    expect(isValidDateKey('2026-13-01')).toBe(false);
    expect(isValidDateKey('2026-1-01')).toBe(false);
    expect(isValidDateKey('')).toBe(false);
  });

  it('adds days across month and year boundaries', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-11-22', 0)).toBe('2026-11-22');
  });

  it('computes day of week (0 = Sunday)', () => {
    expect(dayOfWeek('2026-11-22')).toBe(0);
    expect(dayOfWeek('2026-11-19')).toBe(4);
  });

  it('counts inclusive days and lists keys in a range', () => {
    expect(daysInclusive('2026-11-20', '2026-11-20')).toBe(1);
    expect(daysInclusive('2026-11-28', '2026-12-02')).toBe(5);
    expect(daysInclusive('2026-11-28', '2026-11-27')).toBe(0);
    expect(eachDateKey('2026-11-29', '2026-12-01')).toEqual(['2026-11-29', '2026-11-30', '2026-12-01']);
    expect(eachDateKey('2026-12-01', '2026-11-29')).toEqual([]);
  });

  it('lists every day of a month', () => {
    const nov = monthDateKeys(2026, 11);
    expect(nov).toHaveLength(30);
    expect(nov[0]).toBe('2026-11-01');
    expect(nov[29]).toBe('2026-11-30');
    expect(monthDateKeys(2028, 2)).toHaveLength(29);
  });

  it('finds the next given weekday strictly after a date', () => {
    expect(nextDayOfWeek('2026-11-19', 0)).toBe('2026-11-22');
    expect(nextDayOfWeek('2026-11-22', 0)).toBe('2026-11-29');
    expect(nextDayOfWeek('2026-11-19', 5)).toBe('2026-11-20');
  });
});
