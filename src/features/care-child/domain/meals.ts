import { z } from 'zod';

import type { IconName } from '@/core/ui/icons/paths';
import { parseWith, type Parsed } from './parse';
import { daysSchema } from './timetable';

export const MEAL_SLOTS = ['breakfast', 'lunchbox', 'snack', 'dinner'] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];
export const MEAL_ICON: Readonly<Record<MealSlot, IconName>> = { breakfast: 'sun', lunchbox: 'package', snack: 'leaf', dinner: 'utensils' };

export const mealSchema = z.object({
  childId: z.string().min(1),
  slot: z.enum(MEAL_SLOTS),
  daysOfWeek: daysSchema,
  text: z.string().trim().min(1).max(120),
  lang: z.string().min(2),
});

export interface Meal extends z.output<typeof mealSchema> {
  readonly id: string;
}

export function parseMeal(input: unknown): Parsed<z.output<typeof mealSchema>> {
  return parseWith(mealSchema, input);
}

export function mealsForDay(meals: readonly Meal[], childId: string, dow: number): Meal[] {
  return meals
    .filter((m) => m.childId === childId && m.daysOfWeek.includes(dow))
    .sort((a, b) => MEAL_SLOTS.indexOf(a.slot) - MEAL_SLOTS.indexOf(b.slot));
}

/** Common allergen groups with the ingredient words that usually signal them on SG grocery/meal names. */
const ALLERGEN_GROUPS: readonly (readonly string[])[] = [
  ['peanut', 'groundnut', 'satay', 'kacang'],
  ['tree nut', 'nut', 'almond', 'cashew', 'walnut', 'hazelnut', 'pistachio', 'pecan'],
  ['shellfish', 'prawn', 'shrimp', 'crab', 'lobster', 'crayfish', 'udang', 'hae bee', 'belacan', 'cockle', 'clam', 'mussel', 'oyster', 'scallop'],
  ['fish', 'ikan', 'anchovy', 'ikan bilis', 'salmon', 'tuna', 'cod', 'fish sauce'],
  ['dairy', 'milk', 'cheese', 'yogurt', 'yoghurt', 'cream', 'ghee', 'lactose', 'formula'],
  ['egg', 'telur', 'mayonnaise', 'kaya'],
  ['soy', 'soya', 'tofu', 'tempeh', 'tau', 'edamame', 'soy sauce'],
  ['wheat', 'gluten', 'bread', 'flour', 'noodle', 'mee', 'pasta', 'roti'],
  ['sesame', 'tahini'],
];

const singular = (s: string) => s.toLowerCase().trim().replace(/(es|s)$/, '');

function keywordsFor(allergen: string): string[] {
  const a = allergen.toLowerCase().trim();
  const group = ALLERGEN_GROUPS.find((g) => g.includes(a) || g.includes(singular(a)));
  return group ? [...group] : [a];
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function mentions(text: string, keyword: string): boolean {
  return new RegExp(`(^|[^a-z])${escape(keyword)}(s|es)?([^a-z]|$)`, 'i').test(text);
}

export interface AllergyChild {
  readonly id: string;
  readonly name: string;
  readonly allergies: readonly string[];
}

export interface AllergyWarning {
  readonly childId: string;
  readonly childName: string;
  readonly allergen: string;
}

/** MC4 — which children are allergic to something in this grocery item / meal name. */
export function allergyWarningsFor(itemName: string, children: readonly AllergyChild[]): AllergyWarning[] {
  const text = itemName.trim();
  if (!text) return [];
  return children.flatMap((c) =>
    c.allergies
      .filter((a) => keywordsFor(a).some((k) => mentions(text, k)))
      .map((allergen) => ({ childId: c.id, childName: c.name, allergen })),
  );
}

/** Allergens per meal id for one child (only meals that trigger a warning). */
export function mealWarnings(meals: readonly Meal[], child: AllergyChild): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const m of meals) {
    if (m.childId !== child.id) continue;
    const hits = allergyWarningsFor(m.text, [child]).map((w) => w.allergen);
    if (hits.length) out[m.id] = hits;
  }
  return out;
}
