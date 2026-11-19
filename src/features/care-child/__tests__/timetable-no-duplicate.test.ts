import { timetableToTaskDrafts, type TimetableEntry } from '../domain/timetable';

const entry = (id: string, kind: TimetableEntry['kind']): TimetableEntry =>
  ({ id, childId: 'c1', kind, daysOfWeek: [1, 3], time: '07:00', label: '', labelLang: 'en', place: '' }) as unknown as TimetableEntry;

describe('MC2 timetable → tasks (no duplicates with MC3 check-ins)', () => {
  it('does not create tasks for pick-up / drop-off / school bus, which are check-in items on Today', () => {
    const drafts = timetableToTaskDrafts(
      { id: 'c1', name: 'Chloe' },
      [entry('a', 'pickUp'), entry('b', 'dropOff'), entry('c', 'schoolBus'), entry('d', 'tuition'), entry('e', 'pe')],
      { lang: 'en', createdBy: 'm', kindLabel: (k) => k },
    );
    expect(drafts.map((d) => d.templateId)).toEqual(['careChild:timetable:d']);
  });
});
