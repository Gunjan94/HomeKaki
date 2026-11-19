import { toDateKey } from '@/core/data/clock';
import { MEAL_TAGS, type Diet, type MealLog, type MealTag } from './types';

/** Which food tags break which diet. 'other' diets are free text and have no automatic rule. */
const RULES: Readonly<Record<Diet, readonly MealTag[]>> = {
  diabetic: ['sugary'],
  lowSalt: ['salty'],
  soft: ['hard', 'fried'],
  other: [],
};

/** Common words (English, Malay/Indonesian, Chinese, Singlish) that hint at a tag. */
const KEYWORDS: Readonly<Record<MealTag, readonly string[]>> = {
  sugary: ['sugar', 'sweet', 'cake', 'kuih', 'kueh', 'kopi', 'teh', 'milo', 'soda', 'syrup', 'dessert', 'gula', 'manis', '糖', '甜', '糕'],
  salty: ['salt', 'soy sauce', 'pickled', 'preserved', 'ikan bilis', 'garam', 'asin', 'kecap', '咸', '盐', '酱油'],
  hard: ['nut', 'peanut', 'crispy', 'cracker', 'kerupuk', 'keropok', 'keras', 'kacang', '坚果', '花生', '脆'],
  fried: ['fried', 'goreng', 'deep-fried', '炸', '煎'],
};

const ASCII = /^[\x20-\x7e]+$/;

function matches(text: string, keyword: string): boolean {
  if (!ASCII.test(keyword)) return text.includes(keyword);
  return new RegExp(`\\b${keyword.replace(/[-]/g, '\\-')}`, 'i').test(text);
}

export function inferTags(text: string): MealTag[] {
  return MEAL_TAGS.filter((tag) => KEYWORDS[tag].some((k) => matches(text, k)));
}

export function dietViolations(diets: readonly Diet[], tags: readonly MealTag[]): Diet[] {
  return diets.filter((d) => RULES[d].some((tag) => tags.includes(tag)));
}

export function checkMeal(diets: readonly Diet[], text: string, chosen: readonly MealTag[]): { tags: MealTag[]; violations: Diet[] } {
  const inferred = inferTags(text);
  const tags = MEAL_TAGS.filter((t) => chosen.includes(t) || inferred.includes(t));
  return { tags, violations: dietViolations(diets, tags) };
}

export function fluidTotalMl(logs: readonly MealLog[], elderlyId: string, dateKey: string): number {
  return logs
    .filter((l) => l.elderlyId === elderlyId && l.kind === 'fluid' && toDateKey(new Date(l.at)) === dateKey)
    .reduce((sum, l) => sum + (l.amountMl ?? 0), 0);
}
