import type { CultureId } from '@/core/session/types';

export type PackId = CultureId;
export const PACK_IDS: readonly PackId[] = ['chinese', 'malayMuslim', 'indianHindu', 'christian'];

export type FestivalId =
  | 'cnyEve' | 'cnyDay1' | 'cnyDay2' | 'chapGohMei' | 'qingMing' | 'duanwu' | 'hungryGhost'
  | 'midAutumn' | 'dongzhi' | 'lunarFirst' | 'lunarFifteenth'
  | 'ramadan' | 'hariRayaPuasa' | 'hariRayaHaji'
  | 'deepavali' | 'pongal' | 'thaipusam' | 'navratri'
  | 'goodFriday' | 'easter' | 'christmas';

/** 'approximate' = depends on moon sighting or a regional almanac; confirm closer to the date. */
export type Confidence = 'confirmed' | 'approximate';

export interface FestivalOccurrence {
  /** Stable id, e.g. "cnyDay1-2027-02-06". */
  readonly id: string;
  readonly festivalId: FestivalId;
  readonly pack: PackId;
  readonly date: string; // YYYY-MM-DD (Singapore local)
  readonly endDate?: string; // inclusive, for multi-day periods (Ramadan, Hungry Ghost month, Navratri)
  readonly confidence: Confidence;
}

/**
 * task     → becomes a task on (festival date − daysBefore)
 * shopping → added to the shopping list
 * info     → shown on Today on its day, never completable
 * rule     → standing household guidance (no date)
 */
export type PackItemKind = 'task' | 'shopping' | 'info' | 'rule';

export type ShoppingCategory = 'vegetables' | 'meatFish' | 'dryGoods' | 'household' | 'other';

export interface PackItemTemplate {
  readonly id: string;
  readonly pack: PackId;
  readonly kind: PackItemKind;
  readonly icon: string;
  readonly titleKey: string;
  readonly festivals: readonly FestivalId[];
  readonly daysBefore: number;
  /** Applies on every day of a multi-day festival (e.g. sahur during Ramadan). */
  readonly during?: boolean;
  /** Standing repeat for items not tied to a festival (e.g. weekly prayer-room care). */
  readonly repeat?: { readonly kind: 'weekly'; readonly daysOfWeek: readonly number[] };
  readonly time?: string;
  readonly stepKeys?: readonly string[];
  readonly shopping?: { readonly category: ShoppingCategory; readonly quantityKey?: string };
}

export interface UserText {
  readonly text: string;
  readonly lang: string;
}

export interface ItemOverride {
  readonly enabled?: boolean;
  readonly title?: UserText;
  readonly daysBefore?: number;
}

/** A template with the household's overrides applied. */
export interface ResolvedItem extends PackItemTemplate {
  readonly enabled: boolean;
  readonly customTitle?: UserText;
  readonly edited: boolean;
}

export type Translate = (key: string, opts?: Record<string, unknown>) => string;
