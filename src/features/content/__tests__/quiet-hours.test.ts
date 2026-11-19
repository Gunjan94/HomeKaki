import { atTime, isInQuietHours, parseHm, quietHoursEnd } from '../domain/quiet-hours';

const at = (h: number, m = 0, day = 19) => new Date(2026, 10, day, h, m);
const overnight = { start: '22:00', end: '06:30' };
const daytime = { start: '13:00', end: '15:00' };

describe('parseHm', () => {
  it('parses valid HH:mm and rejects garbage', () => {
    expect(parseHm('06:30')).toBe(390);
    expect(parseHm('23:59')).toBe(1439);
    expect(parseHm('24:00')).toBeNull();
    expect(parseHm('7:00')).toBeNull();
    expect(parseHm('')).toBeNull();
  });
});

describe('isInQuietHours', () => {
  it('handles windows that cross midnight', () => {
    expect(isInQuietHours(at(23), overnight)).toBe(true);
    expect(isInQuietHours(at(22), overnight)).toBe(true);
    expect(isInQuietHours(at(3), overnight)).toBe(true);
    expect(isInQuietHours(at(6, 29), overnight)).toBe(true);
    expect(isInQuietHours(at(6, 30), overnight)).toBe(false);
    expect(isInQuietHours(at(12), overnight)).toBe(false);
    expect(isInQuietHours(at(21, 59), overnight)).toBe(false);
  });

  it('handles same-day windows', () => {
    expect(isInQuietHours(at(14), daytime)).toBe(true);
    expect(isInQuietHours(at(15), daytime)).toBe(false);
    expect(isInQuietHours(at(12, 59), daytime)).toBe(false);
  });

  it('treats missing, empty or invalid windows as no quiet hours', () => {
    expect(isInQuietHours(at(23), undefined)).toBe(false);
    expect(isInQuietHours(at(23), { start: '22:00', end: '22:00' })).toBe(false);
    expect(isInQuietHours(at(23), { start: 'x', end: '06:00' })).toBe(false);
  });
});

describe('quietHoursEnd', () => {
  it('returns the input when outside quiet hours', () => {
    const d = at(12);
    expect(quietHoursEnd(d, overnight)).toBe(d);
  });

  it('moves late-night times to the next morning', () => {
    expect(quietHoursEnd(at(23, 15), overnight)).toEqual(at(6, 30, 20));
  });

  it('moves early-morning times to the same morning', () => {
    expect(quietHoursEnd(at(4), overnight)).toEqual(at(6, 30));
  });

  it('works for same-day windows', () => {
    expect(quietHoursEnd(at(14), daytime)).toEqual(at(15));
  });
});

describe('atTime', () => {
  it('builds a date on the same day at HH:mm', () => {
    expect(atTime(at(9, 45), '07:15')).toEqual(at(7, 15));
    expect(atTime(at(9), 'nope')).toBeNull();
  });
});
