import { resetClock, setClock } from '@/core/data/clock';
import { addDays, dateRange, dayOfWeek, daysInMonth, isDateKey, isTime } from '../domain/dates';
import {
  nextOccurrence,
  occurrenceDate,
  occurrencesInRange,
  occurrencesOnDate,
  occursOn,
  rescheduleOccurrence,
  skipOccurrence,
  upcomingOccurrences,
  weekKeys,
  type Schedulable,
} from '../domain/recurrence';
import type { OccurrenceException } from '../domain/types';

const task = (repeat: Schedulable['repeat'], startDateKey = '2026-11-01', id = 't1'): Schedulable => ({ id, repeat, startDateKey, time: '09:00' });
const dates = (t: Schedulable, from: string, to: string, ex: OccurrenceException[] = []) => occurrencesInRange(t, from, to, ex).map((o) => o.dateKey);

describe('dates', () => {
  it('validates keys and times', () => {
    expect(isDateKey('2026-11-19')).toBe(true);
    expect(isDateKey('2026-02-30')).toBe(false);
    expect(isDateKey('2026-1-1')).toBe(false);
    expect(isTime('23:59')).toBe(true);
    expect(isTime('24:00')).toBe(false);
    expect(isTime('9:00')).toBe(false);
  });
  it('does calendar arithmetic across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(dayOfWeek('2026-11-19')).toBe(4);
    expect(daysInMonth('2026-02-10')).toBe(28);
    expect(dateRange('2026-11-30', '2026-12-02')).toEqual(['2026-11-30', '2026-12-01', '2026-12-02']);
    expect(dateRange('2026-12-02', '2026-11-30')).toEqual([]);
  });
});

describe('occursOn', () => {
  it('once only on its date, regardless of start', () => {
    const r = { kind: 'once', dateKey: '2026-11-20' } as const;
    expect(occursOn(r, '2026-11-20', '2026-12-01')).toBe(true);
    expect(occursOn(r, '2026-11-21', '2026-11-01')).toBe(false);
  });
  it('never before the start date', () => {
    expect(occursOn({ kind: 'daily' }, '2026-10-31', '2026-11-01')).toBe(false);
    expect(occursOn({ kind: 'daily' }, '2026-11-01', '2026-11-01')).toBe(true);
  });
  it('weekdays skips Saturday and Sunday', () => {
    const week = weekKeys('2026-11-15'); // Sunday
    expect(week.map((d) => occursOn({ kind: 'weekdays' }, d, '2026-11-01'))).toEqual([false, true, true, true, true, true, false]);
  });
  it('weekly on chosen days', () => {
    const r = { kind: 'weekly', daysOfWeek: [1, 4] } as const;
    expect(dates(task(r), '2026-11-15', '2026-11-28')).toEqual(['2026-11-16', '2026-11-19', '2026-11-23', '2026-11-26']);
  });
  it('monthly clamps to the last day of short months', () => {
    const r = { kind: 'monthly', dayOfMonth: 31 } as const;
    expect(dates(task(r, '2026-01-01'), '2026-01-01', '2026-04-30')).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
    expect(dates(task({ kind: 'monthly', dayOfMonth: 5 }), '2026-11-01', '2027-01-31')).toEqual(['2026-11-05', '2026-12-05', '2027-01-05']);
  });
});

describe('occurrencesInRange', () => {
  const daily = task({ kind: 'daily' });
  it('generates every day in range with stable keys', () => {
    const occ = occurrencesInRange(daily, '2026-11-19', '2026-11-21');
    expect(occ.map((o) => o.key)).toEqual(['t1@2026-11-19', 't1@2026-11-20', 't1@2026-11-21']);
    expect(occ.every((o) => !o.moved && o.time === '09:00')).toBe(true);
  });
  it('drops skipped occurrences', () => {
    const ex: OccurrenceException[] = [{ taskId: 't1', originalDateKey: '2026-11-20', kind: 'skip' }];
    expect(dates(daily, '2026-11-19', '2026-11-21', ex)).toEqual(['2026-11-19', '2026-11-21']);
  });
  it('moves an occurrence into and out of the range', () => {
    const weekly = task({ kind: 'weekly', daysOfWeek: [4] });
    const ex: OccurrenceException[] = [{ taskId: 't1', originalDateKey: '2026-11-19', kind: 'move', toDateKey: '2026-11-28' }];
    expect(dates(weekly, '2026-11-16', '2026-11-22', ex)).toEqual([]);
    const moved = occurrencesInRange(weekly, '2026-11-23', '2026-11-29', ex);
    expect(moved.map((o) => [o.dateKey, o.originalDateKey, o.moved])).toEqual([
      ['2026-11-26', '2026-11-26', false],
      ['2026-11-28', '2026-11-19', true],
    ]);
  });
  it('ignores exceptions of other tasks and moves of non-occurrences', () => {
    const ex: OccurrenceException[] = [
      { taskId: 'other', originalDateKey: '2026-11-19', kind: 'skip' },
      { taskId: 't1', originalDateKey: '2026-10-01', kind: 'move', toDateKey: '2026-11-19' },
    ];
    expect(dates(daily, '2026-11-19', '2026-11-19', ex)).toEqual(['2026-11-19']);
  });
  it('collects occurrences of many tasks on one date', () => {
    const tasks = [daily, task({ kind: 'weekdays' }, '2026-11-01', 't2'), task({ kind: 'weekly', daysOfWeek: [0] }, '2026-11-01', 't3')];
    expect(occurrencesOnDate(tasks, '2026-11-19').map((o) => o.taskId)).toEqual(['t1', 't2']);
  });
});

describe('reschedule and skip', () => {
  const weekly = task({ kind: 'weekly', daysOfWeek: [4] });
  it('adds, replaces and clears a move immutably', () => {
    const start: OccurrenceException[] = [];
    const a = rescheduleOccurrence(weekly, start, '2026-11-19', '2026-11-21');
    expect(a).toEqual([{ taskId: 't1', originalDateKey: '2026-11-19', kind: 'move', toDateKey: '2026-11-21' }]);
    expect(start).toEqual([]);
    const b = rescheduleOccurrence(weekly, a!, '2026-11-19', '2026-11-22');
    expect(b).toHaveLength(1);
    expect(b![0]).toMatchObject({ toDateKey: '2026-11-22' });
    expect(rescheduleOccurrence(weekly, b!, '2026-11-19', '2026-11-19')).toEqual([]);
  });
  it('refuses dates that are not occurrences', () => {
    expect(rescheduleOccurrence(weekly, [], '2026-11-20', '2026-11-21')).toBeNull();
    expect(skipOccurrence(weekly, [], '2026-11-20')).toBeNull();
  });
  it('skips replace a previous move', () => {
    const moved = rescheduleOccurrence(weekly, [], '2026-11-19', '2026-11-21')!;
    expect(skipOccurrence(weekly, moved, '2026-11-19')).toEqual([{ taskId: 't1', originalDateKey: '2026-11-19', kind: 'skip' }]);
  });
});

describe('upcomingOccurrences (clock)', () => {
  afterEach(() => resetClock());
  it('starts from the injected today', () => {
    setClock(() => new Date(2026, 10, 19, 8, 0));
    expect(upcomingOccurrences(task({ kind: 'weekdays' }), 4).map((o) => o.dateKey)).toEqual(['2026-11-19', '2026-11-20']);
    setClock(() => new Date(2026, 11, 31, 23, 0));
    expect(upcomingOccurrences(task({ kind: 'daily' }), 2).map((o) => o.dateKey)).toEqual(['2026-12-31', '2027-01-01']);
  });
});

describe('occurrenceDate / nextOccurrence', () => {
  afterEach(() => resetClock());
  it('follows moves, hides skips and rejects dates the rule does not produce', () => {
    const weekly = task({ kind: 'weekly', daysOfWeek: [4] });
    const ex: OccurrenceException[] = [
      { taskId: 't1', originalDateKey: '2026-11-12', kind: 'move', toDateKey: '2026-11-13' },
      { taskId: 't1', originalDateKey: '2026-11-19', kind: 'skip' },
      { taskId: 'other', originalDateKey: '2026-11-26', kind: 'skip' },
    ];
    expect(occurrenceDate(weekly, '2026-11-12', ex)).toBe('2026-11-13');
    expect(occurrenceDate(weekly, '2026-11-19', ex)).toBeNull();
    expect(occurrenceDate(weekly, '2026-11-26', ex)).toBe('2026-11-26');
    expect(occurrenceDate(weekly, '2026-11-20', ex)).toBeNull();
    expect(occurrenceDate(weekly, '2026-11-26')).toBe('2026-11-26');
  });
  it('finds the next real occurrence from today', () => {
    setClock(() => new Date(2026, 10, 19, 10));
    expect(nextOccurrence(task({ kind: 'monthly', dayOfMonth: 5 }))?.originalDateKey).toBe('2026-12-05');
    expect(nextOccurrence(task({ kind: 'daily' }))?.originalDateKey).toBe('2026-11-19');
    expect(nextOccurrence(task({ kind: 'once', dateKey: '2026-11-01' }))).toBeNull();
  });
});
