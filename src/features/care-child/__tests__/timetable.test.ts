import { addDaysKey, dayOfWeek, hhmm, isTime } from '../domain/time';
import {
  TIMETABLE_TASK_EMOJI, entriesForDay, parseTimetableEntry, timetableToTaskDrafts, uniformFor, type TimetableEntry,
} from '../domain/timetable';

const child = { id: 'c1', name: 'Chloe' };
const entry = (over: Partial<TimetableEntry>): TimetableEntry => ({
  id: 'e', childId: 'c1', kind: 'pickUp', label: '', labelLang: 'en', daysOfWeek: [1, 2, 3, 4, 5], time: '13:30', place: '', ...over,
});
const labels = { lang: 'en', createdBy: 'm_meiling', kindLabel: (k: string) => `K:${k}` };

describe('time helpers', () => {
  it('derives the weekday of a date key and adds days', () => {
    expect(dayOfWeek('2026-11-19')).toBe(4);
    expect(dayOfWeek('2026-11-22')).toBe(0);
    expect(addDaysKey('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDaysKey('2026-11-01', -1)).toBe('2026-10-31');
  });
  it('formats and validates HH:mm', () => {
    expect(hhmm(new Date(2026, 10, 19, 7, 5))).toBe('07:05');
    expect(isTime('23:59')).toBe(true);
    expect(isTime('24:00')).toBe(false);
    expect(isTime('7:00')).toBe(false);
  });
});

describe('parseTimetableEntry (MC2)', () => {
  it('normalises days (unique, sorted) and validates the time', () => {
    const r = parseTimetableEntry({ childId: 'c1', kind: 'tuition', daysOfWeek: [3, 1, 3], time: '16:00', label: ' Maths ' });
    expect(r.ok && r.value).toEqual({ childId: 'c1', kind: 'tuition', daysOfWeek: [1, 3], time: '16:00', label: 'Maths', labelLang: 'en', place: '' });
  });
  it('rejects empty days, bad days and bad times', () => {
    const r = parseTimetableEntry({ childId: 'c1', kind: 'cca', daysOfWeek: [], time: '25:00' });
    expect(!r.ok && r.issues).toEqual(expect.arrayContaining(['daysOfWeek', 'time']));
    const r2 = parseTimetableEntry({ childId: 'c1', kind: 'cca', daysOfWeek: [7], time: '10:00' });
    expect(r2.ok).toBe(false);
  });
});

describe('timetableToTaskDrafts (MC2)', () => {
  it('turns each entry into a weekly task with the right days, time and source', () => {
    const drafts = timetableToTaskDrafts(child, [
      entry({ id: 'e1', kind: 'cca', time: '06:45', daysOfWeek: [1, 2, 3, 4, 5], place: 'Blk 123 void deck' }),
      entry({ id: 'e2', kind: 'tuition', label: 'Maths tuition', labelLang: 'zh-Hans', daysOfWeek: [3], time: '16:00' }),
    ], labels);
    expect(drafts).toEqual([
      {
        title: 'Chloe: K:cca', lang: 'en', icon: TIMETABLE_TASK_EMOJI.cca, repeat: { kind: 'weekly', daysOfWeek: [1, 2, 3, 4, 5] },
        time: '06:45', steps: ['Blk 123 void deck'], templateId: 'careChild:timetable:e1', createdBy: 'm_meiling', source: 'careChild',
      },
      {
        title: 'Chloe: Maths tuition', lang: 'zh-Hans', icon: '📚', repeat: { kind: 'weekly', daysOfWeek: [3] },
        time: '16:00', templateId: 'careChild:timetable:e2', createdBy: 'm_meiling', source: 'careChild',
      },
    ]);
  });
  it('skips PE-lesson markers (they only drive the uniform checklist) and other children', () => {
    expect(timetableToTaskDrafts(child, [entry({ kind: 'pe', daysOfWeek: [2] }), entry({ childId: 'c2' })], labels)).toEqual([]);
  });
  it('does not mutate its input', () => {
    const list = Object.freeze([Object.freeze(entry({ id: 'e9', kind: 'tuition', daysOfWeek: [5, 1] }))]);
    expect(() => timetableToTaskDrafts(child, list, labels)).not.toThrow();
    expect(list[0].daysOfWeek).toEqual([5, 1]);
    expect(timetableToTaskDrafts(child, list, labels)[0].repeat).toEqual({ kind: 'weekly', daysOfWeek: [1, 5] });
  });
});

describe('entriesForDay / uniformFor (MC7)', () => {
  const list = [
    entry({ id: 'a', kind: 'pickUp', time: '13:30' }),
    entry({ id: 'b', kind: 'dropOff', time: '07:15' }),
    entry({ id: 'c', kind: 'pe', daysOfWeek: [2, 4], time: '08:00' }),
    entry({ id: 'd', kind: 'enrichment', daysOfWeek: [6], time: '10:00' }),
  ];
  it('lists one child\'s entries for a weekday in time order', () => {
    expect(entriesForDay(list, 'c1', 4).map((e) => e.id)).toEqual(['b', 'c', 'a']);
    expect(entriesForDay(list, 'c2', 4)).toEqual([]);
  });
  it('derives PE attire vs school uniform vs none', () => {
    expect(uniformFor(list, 'c1', 4)).toBe('pe');
    expect(uniformFor(list, 'c1', 1)).toBe('school');
    expect(uniformFor(list, 'c1', 6)).toBeNull();
  });
});
