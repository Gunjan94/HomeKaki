import { z } from 'zod';

import type { ShoppingRequest } from '@/core/contracts/shopping';
import { CATEGORIES, DIET_BADGES, SHOPS, UNITS, categoryRank, type Category, type DietBadge, type Shop, type Unit } from './categories';
import { findGroceryEntry, normalizeName } from './dictionary';

export interface LangText {
  readonly text: string;
  readonly lang: string;
}

export type ItemSource = NonNullable<ShoppingRequest['source']> | 'pantry';

export interface Substitution {
  readonly question: LangText;
  readonly askedBy: string;
  readonly askedAt: string;
  readonly answer?: LangText;
  readonly answeredBy?: string;
  readonly answeredAt?: string;
}

export interface ShoppingItem {
  readonly id: string;
  readonly name: LangText;
  readonly quantity?: string;
  readonly unit?: Unit;
  readonly brandNote?: string;
  readonly photoUri?: string;
  readonly category: Category;
  readonly shop?: Shop;
  readonly diet: readonly DietBadge[];
  readonly checked: boolean;
  readonly checkedBy?: string;
  readonly checkedAt?: string;
  readonly substitution?: Substitution;
  readonly source: ItemSource;
  readonly pantryItemId?: string;
  readonly requestedBy?: string;
  readonly createdAt: string;
}

export const langTextSchema = z.object({
  text: z.string().trim().min(1).max(200),
  lang: z.string().min(2).max(10),
});

export const itemInputSchema = z.object({
  name: langTextSchema,
  quantity: z.string().trim().max(20).optional(),
  unit: z.enum(UNITS).optional(),
  brandNote: z.string().trim().max(200).optional(),
  photoUri: z.string().min(1).max(2000).optional(),
  category: z.enum(CATEGORIES).optional(),
  shop: z.enum(SHOPS).optional(),
  diet: z.array(z.enum(DIET_BADGES)).max(DIET_BADGES.length).optional(),
  source: z.enum(['request', 'careElderly', 'careChild', 'carePet', 'culture', 'manual', 'pantry']).optional(),
  pantryItemId: z.string().optional(),
  requestedBy: z.string().optional(),
});
export type ItemInput = z.input<typeof itemInputSchema>;

export type ItemInputError = 'nameRequired' | 'nameTooLong' | 'quantityTooLong' | 'brandTooLong' | 'invalid';

/** Which field the user needs to fix, as an `item.*` message key; null when the input is valid. */
export function itemInputError(input: ItemInput): ItemInputError | null {
  const r = itemInputSchema.safeParse(input);
  if (r.success) return null;
  const issue = r.error.issues[0];
  const field = issue?.path.join('.');
  if (field === 'name.text') return issue.code === 'too_big' ? 'nameTooLong' : 'nameRequired';
  if (field === 'quantity') return 'quantityTooLong';
  if (field === 'brandNote') return 'brandTooLong';
  return 'invalid';
}

const blankToUndefined = (s: string | undefined) => (s && s.trim() ? s.trim() : undefined);

/** Validate input and build a new list item. Category falls back to the dictionary, then 'other'. */
export function buildItem(input: ItemInput, id: string, createdAt: string): ShoppingItem {
  const v = itemInputSchema.parse(input);
  return {
    id,
    name: { text: v.name.text, lang: v.name.lang },
    quantity: blankToUndefined(v.quantity),
    unit: v.unit,
    brandNote: blankToUndefined(v.brandNote),
    photoUri: v.photoUri,
    category: v.category ?? findGroceryEntry(v.name.text)?.category ?? 'other',
    shop: v.shop,
    diet: [...new Set(v.diet ?? [])],
    checked: false,
    source: v.source ?? 'manual',
    pantryItemId: v.pantryItemId,
    requestedBy: v.requestedBy,
    createdAt,
  };
}

/** Two names are the same item if they normalise equal or hit the same dictionary entry ("Eggs" ≈ "Telur"). */
export function sameItemName(a: string, b: string): boolean {
  if (normalizeName(a) === normalizeName(b)) return true;
  const ea = findGroceryEntry(a);
  return !!ea && ea === findGroceryEntry(b);
}

/**
 * Add an item, or merge into an open (unchecked) item with the same name instead of duplicating.
 * Merge keeps the existing item and only fills in / updates details the new request provides.
 */
export function addOrMerge(items: readonly ShoppingItem[], incoming: ShoppingItem): { items: ShoppingItem[]; id: string; merged: boolean } {
  const existing = items.find((i) => !i.checked && sameItemName(i.name.text, incoming.name.text));
  if (!existing) return { items: [...items, incoming], id: incoming.id, merged: false };
  const merged: ShoppingItem = {
    ...existing,
    quantity: incoming.quantity ?? existing.quantity,
    unit: incoming.unit ?? existing.unit,
    brandNote: incoming.brandNote ?? existing.brandNote,
    photoUri: incoming.photoUri ?? existing.photoUri,
    shop: incoming.shop ?? existing.shop,
    diet: [...new Set([...existing.diet, ...incoming.diet])],
    pantryItemId: existing.pantryItemId ?? incoming.pantryItemId,
  };
  return { items: items.map((i) => (i.id === existing.id ? merged : i)), id: existing.id, merged: true };
}

export interface CategoryGroup {
  readonly category: Category;
  readonly items: readonly ShoppingItem[];
}

/** An item belongs to a shop's trip when it has no preferred shop or prefers that one; no shop = every item. */
export function availableAt(item: ShoppingItem, shop: Shop | undefined): boolean {
  return !shop || !item.shop || item.shop === shop;
}

/** D1 — group by category in aisle order; within a group open items first, then by name. */
export function groupByCategory(items: readonly ShoppingItem[], shop?: Shop): CategoryGroup[] {
  const visible = items.filter((i) => availableAt(i, shop));
  return CATEGORIES.map((category) => ({
    category,
    items: visible
      .filter((i) => i.category === category)
      .sort((a, b) => Number(a.checked) - Number(b.checked) || a.name.text.localeCompare(b.name.text)),
  }))
    .filter((g) => g.items.length > 0)
    .sort((a, b) => categoryRank(a.category) - categoryRank(b.category));
}

export function openCount(items: readonly ShoppingItem[]): number {
  return items.filter((i) => !i.checked).length;
}

export function awaitingAnswer(items: readonly ShoppingItem[]): ShoppingItem[] {
  return items.filter((i) => i.substitution && !i.substitution.answer);
}

// ---------- pantry (D5) ----------
export const STOCK_LEVELS = ['full', 'low', 'out'] as const;
export type StockLevel = (typeof STOCK_LEVELS)[number];

export interface PantryItem {
  readonly id: string;
  readonly name: LangText;
  readonly category: Category;
  readonly level: StockLevel;
  readonly updatedAt: string;
  readonly updatedBy?: string;
}

export const pantryInputSchema = z.object({
  name: langTextSchema,
  category: z.enum(CATEGORIES).optional(),
  level: z.enum(STOCK_LEVELS).optional(),
});
export type PantryInput = z.input<typeof pantryInputSchema>;

export function buildPantryItem(input: PantryInput, id: string, at: string, by?: string): PantryItem {
  const v = pantryInputSchema.parse(input);
  return {
    id,
    name: v.name,
    category: v.category ?? findGroceryEntry(v.name.text)?.category ?? 'other',
    level: v.level ?? 'full',
    updatedAt: at,
    updatedBy: by,
  };
}

/** Low or out of stock needs restocking — unless it is already open on the list. */
export function needsRestock(p: PantryItem, items: readonly ShoppingItem[]): boolean {
  if (p.level === 'full') return false;
  return !items.some((i) => !i.checked && (i.pantryItemId === p.id || sameItemName(i.name.text, p.name.text)));
}
