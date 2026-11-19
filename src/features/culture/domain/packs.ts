import { z } from 'zod';

import { ALL_ITEMS } from '../data/packs';
import { addDays } from './dates';
import {
  PACK_IDS, type FestivalId, type FestivalOccurrence, type ItemOverride, type PackId, type PackItemTemplate,
  type ResolvedItem, type Translate, type UserText,
} from './types';

export type Overrides = Readonly<Record<string, ItemOverride>>;

export const MAX_DAYS_BEFORE = 60;
export const MAX_TITLE = 80;

const ordered = (packs: readonly PackId[]): PackId[] => PACK_IDS.filter((p) => packs.includes(p));

/** `enabled === null` means "not customised yet": follow the household's cultures (A2). */
export function effectivePacks(enabled: readonly PackId[] | null, householdCultures: readonly PackId[]): PackId[] {
  return ordered(enabled ?? householdCultures);
}

export function togglePack(
  enabled: readonly PackId[] | null,
  householdCultures: readonly PackId[],
  pack: PackId,
  on: boolean,
): PackId[] {
  const current = effectivePacks(enabled, householdCultures);
  return ordered(on ? [...current, pack] : current.filter((p) => p !== pack));
}

export function resolveItem(template: PackItemTemplate, override: ItemOverride | undefined): ResolvedItem {
  return {
    ...template,
    enabled: override?.enabled ?? true,
    daysBefore: override?.daysBefore ?? template.daysBefore,
    ...(override?.title ? { customTitle: override.title } : {}),
    edited: isEdited(template, override),
  };
}

function isEdited(template: PackItemTemplate, override: ItemOverride | undefined): boolean {
  if (!override) return false;
  const daysChanged = override.daysBefore !== undefined && override.daysBefore !== template.daysBefore;
  return override.enabled === false || !!override.title || daysChanged;
}

export function resolveItems(templates: readonly PackItemTemplate[], overrides: Overrides): ResolvedItem[] {
  return templates.map((tpl) => resolveItem(tpl, overrides[tpl.id]));
}

export function findTemplate(id: string): PackItemTemplate | undefined {
  return ALL_ITEMS.find((i) => i.id === id);
}

/** Items (including disabled ones) of the given packs that belong to a festival. */
export function itemsForFestival(festivalId: FestivalId, packs: readonly PackId[], overrides: Overrides): ResolvedItem[] {
  return resolveItems(
    ALL_ITEMS.filter((i) => packs.includes(i.pack) && i.festivals.includes(festivalId)),
    overrides,
  );
}

export function itemTitle(item: ResolvedItem, t: Translate): { text: string; lang?: string } {
  return item.customTitle ?? { text: t(item.titleKey) };
}

export function itemDueDate(item: ResolvedItem, occ: FestivalOccurrence): string {
  return addDays(occ.date, -item.daysBefore);
}

export function setItemEnabled(overrides: Overrides, itemId: string, enabled: boolean): Overrides {
  return { ...overrides, [itemId]: { ...overrides[itemId], enabled } };
}

/** An edit replaces the whole form: a missing title clears any custom title. */
export function applyItemEdit(overrides: Overrides, itemId: string, edit: ItemEdit): Overrides {
  const { title: _previous, ...rest } = overrides[itemId] ?? {};
  return { ...overrides, [itemId]: { ...rest, ...edit } };
}

export function resetItem(overrides: Overrides, itemId: string): Overrides {
  const { [itemId]: _removed, ...rest } = overrides;
  return rest;
}

export interface ItemEdit {
  readonly title?: UserText;
  readonly daysBefore?: number;
}

export type ItemEditResult =
  | { readonly ok: true; readonly edit: ItemEdit }
  | { readonly ok: false; readonly errors: { readonly title?: 'tooLong'; readonly daysBefore?: 'range' } };

const editSchema = z.object({
  title: z.string().trim().max(MAX_TITLE),
  daysBefore: z.string().trim().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(0).max(MAX_DAYS_BEFORE)),
});

/** Validate the edit form. An empty title means "use the pack's wording". */
export function validateItemEdit(input: { title: string; daysBefore: string }, lang: string): ItemEditResult {
  const parsed = editSchema.safeParse(input);
  if (!parsed.success) {
    const fields = new Set(parsed.error.issues.map((i) => i.path[0]));
    return {
      ok: false,
      errors: {
        ...(fields.has('title') ? { title: 'tooLong' as const } : {}),
        ...(fields.has('daysBefore') ? { daysBefore: 'range' as const } : {}),
      },
    };
  }
  const { title, daysBefore } = parsed.data;
  return { ok: true, edit: { ...(title ? { title: { text: title, lang } } : {}), daysBefore } };
}
