import { qrPath, repeatLabel, type RepeatLabels } from '../domain/format';

const l: RepeatLabels = {
  daily: 'Every day', weekdays: 'Weekdays', dayShort: (d) => `D${d}`, date: (k) => `on ${k}`, monthly: (d) => `day ${d}`,
};

describe('format helpers', () => {
  it('labels every repeat kind', () => {
    expect(repeatLabel({ kind: 'daily' }, l)).toBe('Every day');
    expect(repeatLabel({ kind: 'weekdays' }, l)).toBe('Weekdays');
    expect(repeatLabel({ kind: 'weekly', daysOfWeek: [1, 4] }, l)).toBe('D1 · D4');
    expect(repeatLabel({ kind: 'weekly', daysOfWeek: [0, 1, 2, 3, 4, 5, 6] }, l)).toBe('Every day');
    expect(repeatLabel({ kind: 'monthly', dayOfMonth: 25 }, l)).toBe('day 25');
    expect(repeatLabel({ kind: 'once', dateKey: '2026-11-20' }, l)).toBe('on 2026-11-20');
  });

  it('draws only dark modules, offset by the quiet zone', () => {
    expect(qrPath([[true, false], [false, true]], 1)).toBe('M1 1h1v1h-1zM2 2h1v1h-1z');
    expect(qrPath([[false]])).toBe('');
  });
});
