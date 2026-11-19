import type { HealthReading } from '../domain/types';
import { DEFAULT_THRESHOLDS, checkReading, formatReading, scaleSeries, seriesFor } from '../domain/readings';

describe('checkReading (ME5)', () => {
  it('checks single-value readings against the family range', () => {
    expect(checkReading({ kind: 'sugar', value: 6 }, DEFAULT_THRESHOLDS)).toBe('ok');
    expect(checkReading({ kind: 'sugar', value: 3.5 }, DEFAULT_THRESHOLDS)).toBe('low');
    expect(checkReading({ kind: 'sugar', value: 12 }, DEFAULT_THRESHOLDS)).toBe('high');
    expect(checkReading({ kind: 'temperature', value: 38 }, DEFAULT_THRESHOLDS)).toBe('high');
    expect(checkReading({ kind: 'weight', value: 300 }, DEFAULT_THRESHOLDS)).toBe('ok');
    expect(checkReading({ kind: 'weight', value: 40 }, { ...DEFAULT_THRESHOLDS, weight: { min: 45 } })).toBe('low');
  });

  it('checks both blood-pressure numbers; high wins over low', () => {
    expect(checkReading({ kind: 'bp', value: 120, value2: 80 }, DEFAULT_THRESHOLDS)).toBe('ok');
    expect(checkReading({ kind: 'bp', value: 150, value2: 80 }, DEFAULT_THRESHOLDS)).toBe('high');
    expect(checkReading({ kind: 'bp', value: 120, value2: 95 }, DEFAULT_THRESHOLDS)).toBe('high');
    expect(checkReading({ kind: 'bp', value: 85, value2: 70 }, DEFAULT_THRESHOLDS)).toBe('low');
    expect(checkReading({ kind: 'bp', value: 150, value2: 50 }, DEFAULT_THRESHOLDS)).toBe('high');
    expect(checkReading({ kind: 'bp', value: 120 }, DEFAULT_THRESHOLDS)).toBe('ok');
  });

  it('includes the limit itself in the range', () => {
    expect(checkReading({ kind: 'sugar', value: 10 }, DEFAULT_THRESHOLDS)).toBe('ok');
    expect(checkReading({ kind: 'sugar', value: 4 }, DEFAULT_THRESHOLDS)).toBe('ok');
  });

  it('formats values with units', () => {
    expect(formatReading({ kind: 'bp', value: 120, value2: 80 })).toBe('120/80 mmHg');
    expect(formatReading({ kind: 'sugar', value: 6.2 })).toBe('6.2 mmol/L');
    expect(formatReading({ kind: 'temperature', value: 36.8 })).toBe('36.8 °C');
    expect(formatReading({ kind: 'weight', value: 52 })).toBe('52 kg');
  });
});

describe('seriesFor', () => {
  const r = (over: Partial<HealthReading>): HealthReading => ({
    id: 'r', elderlyId: 'el1', kind: 'sugar', value: 5, at: '2026-11-19T00:00:00.000Z', loggedBy: 'm', ...over,
  });
  it('keeps the latest readings of one kind, oldest first', () => {
    const list = [
      r({ id: 'c', at: '2026-11-19T00:00:00.000Z' }), r({ id: 'a', at: '2026-11-17T00:00:00.000Z' }),
      r({ id: 'b', at: '2026-11-18T00:00:00.000Z' }), r({ id: 'bp', kind: 'bp' }), r({ id: 'other', elderlyId: 'el2' }),
    ];
    expect(seriesFor(list, 'el1', 'sugar').map((x) => x.id)).toEqual(['a', 'b', 'c']);
    expect(seriesFor(list, 'el1', 'sugar', 2).map((x) => x.id)).toEqual(['b', 'c']);
  });
});

describe('scaleSeries (chart)', () => {
  const box = { width: 200, height: 100, pad: 10 };
  it('maps time to x and value to y (higher value = smaller y) inside the padding', () => {
    const s = scaleSeries([{ t: 0, v: 0 }, { t: 10, v: 10 }], box);
    expect(s.points[0].x).toBe(10);
    expect(s.points[1].x).toBe(190);
    expect(s.points[0].y).toBeGreaterThan(s.points[1].y);
    expect(s.points.every((p) => p.y >= 10 && p.y <= 90)).toBe(true);
    expect(s.path.startsWith('M10,')).toBe(true);
    expect(s.path).toContain(' L190,');
    expect(s.path2).toBeUndefined();
  });

  it('includes the threshold band in the y domain and returns its pixel edges', () => {
    const s = scaleSeries([{ t: 0, v: 5 }, { t: 1, v: 6 }], box, { min: 4, max: 10 });
    expect(s.yMin).toBeLessThanOrEqual(4);
    expect(s.yMax).toBeGreaterThanOrEqual(10);
    expect(s.band).toBeDefined();
    expect(s.band!.top).toBeLessThan(s.band!.bottom);
    expect(s.toY(10)).toBe(s.band!.top);
  });

  it('handles a single point, flat values and second series (diastolic)', () => {
    const one = scaleSeries([{ t: 5, v: 7, v2: 3 }], box);
    expect(one.points[0].x).toBe(100);
    expect(one.yMax).toBeGreaterThan(one.yMin);
    expect(one.points[0].y2).toBeDefined();
    expect(one.path2).toMatch(/^M100,/);
    expect(scaleSeries([], box)).toMatchObject({ points: [], path: '' });
  });

  it('draws only the band edge that is set', () => {
    const s = scaleSeries([{ t: 0, v: 5 }], box, { max: 10 });
    expect(s.band!.top).toBe(s.toY(10));
    expect(s.band!.bottom).toBe(box.height - box.pad);
  });
});
