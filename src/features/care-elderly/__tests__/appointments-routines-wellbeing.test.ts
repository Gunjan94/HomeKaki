import type { Appointment, CareRoutine, WellbeingCheck } from '../domain/types';
import { appointmentsOn, buildChecklist, checklistProgress, localIso, toggleItem, upcomingAppointments } from '../domain/appointments';
import { ROUTINE_TEMPLATES, isRoutineDone, routineToTaskDraft } from '../domain/routines';
import { FACE_TONES, incidentSeverity, upsertCheck } from '../domain/wellbeing';

const appt = (over: Partial<Appointment> = {}): Appointment => ({
  id: 'a1', elderlyId: 'el1', place: 'polyclinic', clinicName: 'Tampines Polyclinic', lang: 'en',
  at: new Date(2026, 10, 22, 9, 30).toISOString(), checklist: buildChecklist([]), attended: false, ...over,
});

describe('appointments (ME6)', () => {
  it('starts with NRIC, appointment card and medicine list, plus extra items', () => {
    const list = buildChecklist(['Glasses', '  ', 'Glasses']);
    expect(list.map((i) => i.key ?? i.text)).toEqual(['nric', 'apptCard', 'medList', 'Glasses']);
    expect(list.every((i) => !i.done)).toBe(true);
    expect(new Set(list.map((i) => i.id)).size).toBe(list.length);
  });

  it('ticks items immutably and reports progress', () => {
    const a = appt();
    const b = toggleItem(a, 'bring-nric');
    expect(a.checklist[0].done).toBe(false);
    expect(b.checklist[0].done).toBe(true);
    expect(checklistProgress(b)).toEqual({ done: 1, total: 3 });
    expect(toggleItem(b, 'bring-nric').checklist[0].done).toBe(false);
  });

  it('lists upcoming (not attended, from today) sorted, and by day', () => {
    const now = new Date(2026, 10, 19, 15);
    const list = [
      appt({ id: 'later' }),
      appt({ id: 'earlyToday', at: new Date(2026, 10, 19, 9).toISOString() }),
      appt({ id: 'past', at: new Date(2026, 10, 18, 9).toISOString() }),
      appt({ id: 'done', attended: true }),
      appt({ id: 'other', elderlyId: 'el2' }),
    ];
    expect(upcomingAppointments(list, 'el1', now).map((a) => a.id)).toEqual(['earlyToday', 'later']);
    expect(appointmentsOn(list, '2026-11-22').map((a) => a.id)).toEqual(['later', 'done', 'other']);
  });
});

describe('routines (ME4)', () => {
  const routine: CareRoutine = { id: 'r1', elderlyId: 'el1', kind: 'walk', time: '17:00', lang: 'en', note: 'Use stick' };
  it('has a template for each kind', () => {
    expect(Object.keys(ROUTINE_TEMPLATES).sort()).toEqual(['bathing', 'physio', 'toileting', 'walk']);
    expect(ROUTINE_TEMPLATES.walk.stepKeys.length).toBeGreaterThan(0);
  });
  it('turns a routine into a daily care task draft', () => {
    expect(routineToTaskDraft(routine, { title: 'Walk', lang: 'en', steps: ['Shoes'], createdBy: 'm_meiling' })).toEqual({
      title: 'Walk', lang: 'en', icon: ROUTINE_TEMPLATES.walk.taskEmoji, repeat: { kind: 'daily' }, time: '17:00',
      steps: ['Shoes', 'Use stick'], templateId: 'careElderly.walk', createdBy: 'm_meiling', source: 'careElderly',
    });
    const noNote = routineToTaskDraft({ ...routine, note: undefined, time: undefined }, { title: 'Walk', lang: 'en', steps: [], createdBy: 'm' });
    expect(noNote.steps).toEqual([]);
    expect(noNote.time).toBeUndefined();
  });
  it('knows whether a routine was done on a day', () => {
    const done = [{ routineId: 'r1', dateKey: '2026-11-19', by: 'm' }];
    expect(isRoutineDone(done, 'r1', '2026-11-19')).toBe(true);
    expect(isRoutineDone(done, 'r1', '2026-11-20')).toBe(false);
  });
});

describe('wellbeing (ME7)', () => {
  const check = (over: Partial<WellbeingCheck>): WellbeingCheck => ({
    id: 'w1', elderlyId: 'el1', dateKey: '2026-11-19', at: 'x', by: 'm', ...over,
  });
  it('treats a fall as urgent and other incidents as warnings', () => {
    expect(incidentSeverity('fall')).toBe('urgent');
    expect(incidentSeverity('dizziness')).toBe('warning');
    expect(incidentSeverity('other')).toBe('warning');
  });
  it('merges checks for the same person and day', () => {
    const first = [check({ mood: 3 })];
    const next = upsertCheck(first, check({ id: 'w2', sleep: 1 }));
    expect(next).toEqual([check({ mood: 3, sleep: 1 })]);
    expect(first[0].sleep).toBeUndefined();
    expect(upsertCheck(next, check({ id: 'w3', dateKey: '2026-11-20' }))).toHaveLength(2);
  });
  it('has a face for each level', () => {
    expect(Object.keys(FACE_TONES)).toEqual(['1', '2', '3']);
  });
});

describe('localIso', () => {
  it('combines a local date and time, rejecting impossible values', () => {
    expect(localIso('2026-11-22', '09:30')).toBe(new Date(2026, 10, 22, 9, 30).toISOString());
    expect(localIso('2026-02-30', '09:30')).toBeUndefined();
    expect(localIso('22/11/2026', '09:30')).toBeUndefined();
    expect(localIso('2026-11-22', '9.30')).toBeUndefined();
  });
});
