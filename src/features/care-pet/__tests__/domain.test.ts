import { addDaysToKey, daysBetween, parseDateKey } from '../domain/dates';
import { buildDayPlan } from '../domain/day-plan';
import { dutiesForPetType, dutySlots, isDutyDue } from '../domain/duties';
import { healthAlertSeverity } from '../domain/health';
import {
  completeMedication, dueState, nextGroomingDue, remindersToSend, upcomingReminders,
} from '../domain/schedule';
import {
  PET_TYPES, appointmentInputSchema, feedingInputSchema, groomingInputSchema, healthNoteInputSchema,
  medicationInputSchema, petInputSchema, splitList, supplyInputSchema,
} from '../domain/schemas';
import type { Medication, Pet, PetData } from '../domain/types';

const TODAY = '2026-11-19';

describe('dates', () => {
  it('parses, adds and diffs calendar days across months and years', () => {
    expect(parseDateKey('2026-02-03').getMonth()).toBe(1);
    expect(addDaysToKey('2026-12-30', 3)).toBe('2027-01-02');
    expect(daysBetween('2026-11-19', '2026-11-26')).toBe(7);
    expect(daysBetween('2026-11-26', '2026-11-19')).toBe(-7);
  });
});

describe('dutiesForPetType (MP3)', () => {
  it('derives walks for dogs, litter for cats and cage / tank cleaning for birds and fish', () => {
    expect(dutiesForPetType('dog').map((d) => d.duty)).toEqual(['walk']);
    expect(dutiesForPetType('cat').map((d) => d.duty)).toEqual(['litter']);
    expect(dutiesForPetType('bird').map((d) => d.duty)).toEqual(['waterChange', 'cageClean']);
    expect(dutiesForPetType('fish').map((d) => d.duty)).toEqual(['tankClean']);
    expect(dutiesForPetType('hamster').map((d) => d.duty)).toEqual(['cageClean']);
    expect(dutiesForPetType('rabbit').map((d) => d.duty)).toEqual(['cageClean']);
    expect(dutiesForPetType('other')).toEqual([]);
  });

  it('never walks a cat or a fish', () => {
    for (const type of PET_TYPES) {
      const duties = dutiesForPetType(type).map((d) => d.duty);
      expect(duties.includes('walk')).toBe(type === 'dog');
      expect(duties.includes('litter')).toBe(type === 'cat');
    }
  });

  it('gives dogs two timed walk slots and other duties one any-time slot', () => {
    expect(dutySlots(dutiesForPetType('dog')[0])).toEqual(['07:30', '18:30']);
    expect(dutySlots(dutiesForPetType('cat')[0])).toEqual(['any']);
  });

  it('makes interval duties due only after the interval', () => {
    const tank = dutiesForPetType('fish')[0];
    expect(isDutyDue(tank, TODAY)).toBe(true);
    expect(isDutyDue(tank, TODAY, '2026-11-15')).toBe(false);
    expect(isDutyDue(tank, TODAY, '2026-11-12')).toBe(true);
    expect(isDutyDue(dutiesForPetType('cat')[0], TODAY, '2026-11-18')).toBe(true);
  });
});

describe('grooming & due dates (MP4)', () => {
  it('computes next due from last done + N weeks, or the set-up day', () => {
    expect(nextGroomingDue({ everyWeeks: 6, lastDone: '2026-10-08', createdOn: '2026-01-01' })).toBe('2026-11-19');
    expect(nextGroomingDue({ everyWeeks: 2, createdOn: '2026-11-20' })).toBe('2026-11-20');
  });

  it('classifies due state', () => {
    expect(dueState('2026-11-18', TODAY)).toBe('overdue');
    expect(dueState(TODAY, TODAY)).toBe('today');
    expect(dueState('2026-11-26', TODAY)).toBe('soon');
    expect(dueState('2026-11-27', TODAY)).toBe('later');
    expect(dueState('2026-11-21', TODAY, 1)).toBe('later');
  });
});

const med = (over: Partial<Medication> = {}): Medication => ({
  id: 'md1', petId: 'p1', kind: 'licence', name: 'AVS dog licence', everyDays: 365, nextDue: TODAY, active: true, lang: 'en', ...over,
});

describe('medications, vaccinations & licences (MP5)', () => {
  it('rolls a yearly licence forward from its due date, keeping the anniversary', () => {
    const done = completeMedication(med({ nextDue: '2026-11-15' }), TODAY);
    expect(done.nextDue).toBe('2027-11-15');
    expect(done.lastDone).toBe(TODAY);
    expect(done.active).toBe(true);
  });

  it('skips missed cycles so the next due date is always in the future', () => {
    expect(completeMedication(med({ everyDays: 30, nextDue: '2026-09-01' }), TODAY).nextDue).toBe('2026-11-30');
  });

  it('closes one-off items', () => {
    const done = completeMedication(med({ everyDays: 0 }), TODAY);
    expect(done.active).toBe(false);
    expect(done.nextDue).toBe(TODAY);
  });

  it('does not mutate its input', () => {
    const m = med();
    completeMedication(m, TODAY);
    expect(m.lastDone).toBeUndefined();
  });

  it('lists upcoming reminders soonest first and only sends medication reminders once', () => {
    const reminders = upcomingReminders({
      medications: [med({ nextDue: '2026-11-25' }), med({ id: 'md2', kind: 'vaccination', nextDue: '2027-03-01' }), med({ id: 'md3', active: false })],
      appointments: [
        { id: 'a1', petId: 'p1', date: '2026-11-21', time: '10:00', clinic: 'Vet', reason: 'Check-up', lang: 'en', done: false },
        { id: 'a2', petId: 'p1', date: '2026-11-10', time: '10:00', clinic: 'Vet', reason: 'Past', lang: 'en', done: false },
        { id: 'a3', petId: 'p1', date: '2026-11-21', time: '09:00', clinic: 'Vet', reason: 'Done', lang: 'en', done: true },
      ],
      grooming: [{ id: 'g1', petId: 'p1', kind: 'bath', everyWeeks: 2, lastDone: '2026-11-01', createdOn: '2026-01-01' }],
    }, TODAY);
    expect(reminders.map((r) => r.key)).toEqual(['g1:2026-11-15', 'a1:2026-11-21', 'md1:2026-11-25']);
    expect(reminders[0].state).toBe('overdue');
    expect(remindersToSend(reminders, []).map((r) => r.refId)).toEqual(['md1']);
    expect(remindersToSend(reminders, ['md1:2026-11-25'])).toEqual([]);
  });

  it('orders same-day reminders by time', () => {
    const appts = ['11:00', '09:00'].map((time, i) => ({ id: `a${i}`, petId: 'p', date: TODAY, time, clinic: 'c', reason: 'r', lang: 'en', done: false }));
    expect(upcomingReminders({ medications: [], appointments: appts, grooming: [] }, TODAY).map((r) => r.time)).toEqual(['09:00', '11:00']);
  });
});

describe('health alerts (MP7)', () => {
  it('treats injuries as urgent and other symptoms as warnings', () => {
    expect(healthAlertSeverity('injury')).toBe('urgent');
    expect(healthAlertSeverity('vomiting')).toBe('warning');
    expect(healthAlertSeverity('notEating')).toBe('warning');
  });
});

describe('validation (zod)', () => {
  const pet = { name: 'Mochi', type: 'dog', breed: 'Shiba Inu', allergies: ['chicken'], microchip: '900123456789012', lang: 'en' };

  it('accepts a valid pet profile and blanks optional fields', () => {
    const r = petInputSchema.parse({ ...pet, diet: '  ', vetPhone: '' });
    expect(r.diet).toBeUndefined();
    expect(r.vetPhone).toBeUndefined();
    expect(petInputSchema.parse({ ...pet, microchip: '' }).microchip).toBeUndefined();
    expect(petInputSchema.parse({ name: 'X', type: 'fish', lang: 'en' }).allergies).toEqual([]);
  });

  it('rejects bad pet input', () => {
    expect(petInputSchema.safeParse({ ...pet, name: ' ' }).success).toBe(false);
    expect(petInputSchema.safeParse({ ...pet, type: 'tiger' }).success).toBe(false);
    expect(petInputSchema.safeParse({ ...pet, microchip: '12345' }).success).toBe(false);
    expect(petInputSchema.safeParse({ ...pet, microchip: '12345678901' }).success).toBe(false);
    expect(petInputSchema.safeParse({ ...pet, vetPhone: 'call me' }).success).toBe(false);
  });

  it('validates feeding, grooming, medication and appointment input', () => {
    const feed = { petId: 'p1', time: '08:00', food: 'Kibble', portion: '1 cup', lang: 'en' };
    expect(feedingInputSchema.safeParse(feed).success).toBe(true);
    expect(feedingInputSchema.safeParse({ ...feed, time: '25:00' }).success).toBe(false);
    expect(feedingInputSchema.safeParse({ ...feed, portion: '' }).success).toBe(false);
    expect(groomingInputSchema.parse({ petId: 'p1', kind: 'bath', everyWeeks: '2' }).everyWeeks).toBe(2);
    expect(groomingInputSchema.safeParse({ petId: 'p1', kind: 'bath', everyWeeks: 0 }).success).toBe(false);
    const m = { petId: 'p1', kind: 'licence', name: 'AVS licence', everyDays: '365', nextDue: '2026-12-01', lang: 'en' };
    expect(medicationInputSchema.parse(m).everyDays).toBe(365);
    expect(medicationInputSchema.safeParse({ ...m, nextDue: '2026-13-01' }).success).toBe(false);
    const a = { petId: 'p1', date: '2026-11-21', time: '10:00', clinic: 'Mount Pleasant', reason: 'Vaccine', lang: 'en' };
    expect(appointmentInputSchema.safeParse(a).success).toBe(true);
    expect(appointmentInputSchema.safeParse({ ...a, clinic: '' }).success).toBe(false);
  });

  it('requires a description for "other" health notes and a name for supplies', () => {
    expect(healthNoteInputSchema.safeParse({ petId: 'p', symptom: 'vomiting', text: '', lang: 'id' }).success).toBe(true);
    expect(healthNoteInputSchema.safeParse({ petId: 'p', symptom: 'other', text: ' ', lang: 'id' }).success).toBe(false);
    expect(supplyInputSchema.safeParse({ name: '', lang: 'en' }).success).toBe(false);
    expect(supplyInputSchema.parse({ name: 'Kibble', quantity: '', lang: 'en' }).quantity).toBeUndefined();
  });

  it('splits comma / newline lists', () => {
    expect(splitList(' chicken, beef\n\n grapes ,')).toEqual(['chicken', 'beef', 'grapes']);
  });
});

const dog: Pet = { id: 'p1', name: 'Mochi', type: 'dog', allergies: [], lang: 'en' };
const fish: Pet = { id: 'p2', name: 'Bubbles', type: 'fish', allergies: [], lang: 'en' };
const empty: PetData = {
  pets: [], feedings: [], feedLogs: [], careLogs: [], grooming: [], medications: [], appointments: [], healthNotes: [], remindedKeys: [],
};

describe('buildDayPlan', () => {
  const data: PetData = {
    ...empty,
    pets: [dog, fish],
    feedings: [
      { id: 'f1', petId: 'p1', time: '08:00', food: 'Kibble', portion: '1 cup', lang: 'en' },
      { id: 'f2', petId: 'p1', time: '18:00', food: 'Kibble', portion: '1 cup', lang: 'en' },
      { id: 'fx', petId: 'gone', time: '09:00', food: 'x', portion: 'x', lang: 'en' },
    ],
    feedLogs: [{ id: 'l1', scheduleId: 'f1', petId: 'p1', date: TODAY, at: '', byMemberId: 'h' }],
    careLogs: [
      { id: 'c1', petId: 'p1', duty: 'walk', slot: '07:30', date: TODAY, at: '', byMemberId: 'h' },
      { id: 'c2', petId: 'p2', duty: 'tankClean', slot: 'any', date: '2026-11-16', at: '', byMemberId: 'h' },
    ],
    grooming: [
      { id: 'g1', petId: 'p1', kind: 'bath', everyWeeks: 2, lastDone: '2026-11-05', createdOn: '2026-01-01' },
      { id: 'g2', petId: 'p1', kind: 'grooming', everyWeeks: 6, lastDone: '2026-11-01', createdOn: '2026-01-01' },
      { id: 'g3', petId: 'p1', kind: 'nails', everyWeeks: 4, lastDone: '2026-10-01', createdOn: '2026-01-01' },
    ],
    medications: [
      med({ id: 'm1', petId: 'p1', kind: 'medication', name: 'Heartworm', everyDays: 30, nextDue: TODAY }),
      med({ id: 'm2', petId: 'p1', nextDue: '2026-12-19' }),
      med({ id: 'm3', petId: 'p1', nextDue: '2027-11-19', lastDone: TODAY }),
    ],
    appointments: [
      { id: 'a1', petId: 'p1', date: TODAY, time: '15:00', clinic: 'Vet', reason: 'Check-up', lang: 'en', done: false },
      { id: 'a2', petId: 'p1', date: '2026-11-20', time: '15:00', clinic: 'Vet', reason: 'Later', lang: 'en', done: false },
    ],
  };

  it('lists today’s feeds, walks, due grooming, meds and vet visits in time order', () => {
    const plan = buildDayPlan(data, TODAY);
    expect(plan.map((e) => [e.id, e.done])).toEqual([
      ['duty:p1:walk:07:30:2026-11-19', true],
      ['feed:f1:2026-11-19', true],
      ['appt:a1', false],
      ['feed:f2:2026-11-19', false],
      ['duty:p1:walk:18:30:2026-11-19', false],
      ['groom:g1:2026-11-19', false],
      ['groom:g3:2026-11-19', false],
      ['med:m1:2026-11-19', false],
      ['med:m3:2026-11-19', true],
    ]);
    const g3 = plan.find((e) => e.id === 'groom:g3:2026-11-19');
    expect(g3?.kind === 'grooming' && g3.overdue).toBe(true);
  });

  it('shows a weekly tank clean when due and keeps it once done today', () => {
    const due = buildDayPlan({ ...data, careLogs: [{ ...data.careLogs[1], date: '2026-11-12' }] }, TODAY);
    expect(due.some((e) => e.id === 'duty:p2:tankClean:any:2026-11-19' && !e.done)).toBe(true);
    const doneToday = buildDayPlan({ ...data, careLogs: [{ ...data.careLogs[1], date: TODAY }] }, TODAY);
    expect(doneToday.some((e) => e.id === 'duty:p2:tankClean:any:2026-11-19' && e.done)).toBe(true);
  });

  it('marks grooming done on the day it was done and is empty with no pets', () => {
    const plan = buildDayPlan({ ...data, grooming: [{ ...data.grooming[0], lastDone: TODAY }] }, TODAY);
    expect(plan.find((e) => e.kind === 'grooming')?.done).toBe(true);
    expect(buildDayPlan(empty, TODAY)).toEqual([]);
  });
});
