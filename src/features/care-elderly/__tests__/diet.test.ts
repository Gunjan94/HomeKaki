import type { MealLog } from '../domain/types';
import { checkMeal, dietViolations, fluidTotalMl, inferTags } from '../domain/diet';

describe('diet rules (ME3)', () => {
  it('infers tags from words in several languages', () => {
    expect(inferTags('Kopi with sugar')).toEqual(['sugary']);
    expect(inferTags('Nasi goreng asin')).toEqual(['salty', 'fried']);
    expect(inferTags('甜 糕')).toEqual(['sugary']);
    expect(inferTags('Peanuts')).toEqual(['hard']);
    expect(inferTags('Plain porridge')).toEqual([]);
  });

  it('flags only the diets a tag breaks', () => {
    expect(dietViolations(['diabetic'], ['sugary'])).toEqual(['diabetic']);
    expect(dietViolations(['lowSalt', 'soft'], ['salty', 'fried'])).toEqual(['lowSalt', 'soft']);
    expect(dietViolations(['soft'], ['hard'])).toEqual(['soft']);
    expect(dietViolations(['other'], ['sugary', 'salty', 'hard', 'fried'])).toEqual([]);
    expect(dietViolations([], ['sugary'])).toEqual([]);
  });

  it('merges chosen and inferred tags without duplicates', () => {
    expect(checkMeal(['diabetic'], 'Teh tarik', ['sugary'])).toEqual({ tags: ['sugary'], violations: ['diabetic'] });
    expect(checkMeal(['diabetic'], 'Steamed fish', [])).toEqual({ tags: [], violations: [] });
  });

  it('totals fluids for one person and day', () => {
    const log = (over: Partial<MealLog>): MealLog => ({
      id: 'x', elderlyId: 'el1', kind: 'fluid', text: 'Water', lang: 'en', tags: [], warnings: [],
      amountMl: 200, at: new Date(2026, 10, 19, 9).toISOString(), loggedBy: 'm', ...over,
    });
    const logs = [
      log({}), log({ amountMl: 300 }), log({ kind: 'meal', amountMl: undefined }),
      log({ elderlyId: 'el2' }), log({ at: new Date(2026, 10, 18, 9).toISOString() }), log({ amountMl: undefined }),
    ];
    expect(fluidTotalMl(logs, 'el1', '2026-11-19')).toBe(500);
  });
});
