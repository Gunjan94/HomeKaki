import { allergyWarningsFor, mealsForDay, mealWarnings, parseMeal, type Meal } from '../domain/meals';
import { parseRoutine, routinesForDay, type Routine } from '../domain/routines';

const kids = [
  { id: 'c1', name: 'Chloe', allergies: ['Peanut', 'Shellfish'] },
  { id: 'c2', name: 'Lucas', allergies: ['dairy', 'Eggs'] },
  { id: 'c3', name: 'Ethan', allergies: [] },
];

describe('allergyWarningsFor (MC4)', () => {
  it('flags grocery items that contain a child allergen, including common synonyms', () => {
    expect(allergyWarningsFor('Peanut butter', kids)).toEqual([{ childId: 'c1', childName: 'Chloe', allergen: 'Peanut' }]);
    expect(allergyWarningsFor('Satay sauce', kids)).toEqual([{ childId: 'c1', childName: 'Chloe', allergen: 'Peanut' }]);
    expect(allergyWarningsFor('Tiger prawns 500g', kids)).toEqual([{ childId: 'c1', childName: 'Chloe', allergen: 'Shellfish' }]);
    expect(allergyWarningsFor('Fresh milk', kids)).toEqual([{ childId: 'c2', childName: 'Lucas', allergen: 'dairy' }]);
    expect(allergyWarningsFor('Kaya toast with EGG', kids)).toEqual([{ childId: 'c2', childName: 'Lucas', allergen: 'Eggs' }]);
  });
  it('matches whole words only and returns nothing for safe or blank items', () => {
    expect(allergyWarningsFor('Eggplant', kids)).toEqual([]);
    expect(allergyWarningsFor('Rice', kids)).toEqual([]);
    expect(allergyWarningsFor('   ', kids)).toEqual([]);
  });
  it('reports each child once per allergen even if several keywords match', () => {
    expect(allergyWarningsFor('Prawn and crab bee hoon', kids)).toHaveLength(1);
  });
  it('treats a custom allergen literally', () => {
    expect(allergyWarningsFor('Kiwi fruit', [{ id: 'x', name: 'X', allergies: ['kiwi'] }])).toEqual([{ childId: 'x', childName: 'X', allergen: 'kiwi' }]);
  });
});

describe('meal plan', () => {
  const meals: Meal[] = [
    { id: 'm1', childId: 'c1', slot: 'lunchbox', daysOfWeek: [1, 3], text: 'Egg sandwich', lang: 'en' },
    { id: 'm2', childId: 'c1', slot: 'breakfast', daysOfWeek: [1], text: 'Peanut pancake', lang: 'en' },
    { id: 'm3', childId: 'c2', slot: 'snack', daysOfWeek: [1], text: 'Banana', lang: 'en' },
  ];
  it('orders a day by meal slot', () => {
    expect(mealsForDay(meals, 'c1', 1).map((m) => m.id)).toEqual(['m2', 'm1']);
  });
  it('maps meals to allergy warnings for that child only', () => {
    expect(mealWarnings(meals, kids[0])).toEqual({ m2: ['Peanut'] });
  });
  it('validates meal input', () => {
    expect(parseMeal({ childId: 'c1', slot: 'lunchbox', daysOfWeek: [5, 1], text: ' Fried rice ', lang: 'en' })).toEqual({
      ok: true, value: { childId: 'c1', slot: 'lunchbox', daysOfWeek: [1, 5], text: 'Fried rice', lang: 'en' },
    });
    expect(parseMeal({ childId: 'c1', slot: 'brunch', daysOfWeek: [1], text: '', lang: 'en' }).ok).toBe(false);
  });
});

describe('routines (MC5)', () => {
  const routines: Routine[] = [
    { id: 'r1', childId: 'c1', kind: 'bedtime', time: '21:00', daysOfWeek: [0, 1, 2, 3, 4, 5, 6] },
    { id: 'r2', childId: 'c1', kind: 'homework', time: '15:00', daysOfWeek: [1, 2, 3, 4, 5], minutes: 60 },
    { id: 'r3', childId: 'c2', kind: 'bath', time: '18:30', daysOfWeek: [1] },
  ];
  it('lists a child\'s routines for a weekday in time order', () => {
    expect(routinesForDay(routines, 'c1', 1).map((r) => r.id)).toEqual(['r2', 'r1']);
    expect(routinesForDay(routines, 'c1', 0).map((r) => r.id)).toEqual(['r1']);
    expect(routinesForDay(routines, undefined, 1).map((r) => r.id)).toEqual(['r2', 'r3', 'r1']);
  });
  it('requires a screen-time limit for screen time and validates minutes', () => {
    expect(parseRoutine({ childId: 'c1', kind: 'screenTime', time: '19:00', daysOfWeek: [1] }).ok).toBe(false);
    expect(parseRoutine({ childId: 'c1', kind: 'screenTime', time: '19:00', daysOfWeek: [1], minutes: 30 }).ok).toBe(true);
    expect(parseRoutine({ childId: 'c1', kind: 'bath', time: '19:00', daysOfWeek: [1], minutes: 1000 }).ok).toBe(false);
  });
});
