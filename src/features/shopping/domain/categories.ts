import type { ShoppingRequest } from '@/core/contracts/shopping';

export type Category = NonNullable<ShoppingRequest['category']>;

export const CATEGORIES = [
  'vegetables', 'meatFish', 'dryGoods', 'household', 'baby', 'pet', 'pharmacy', 'other',
] as const satisfies readonly Category[];

export const CATEGORY_ICONS: Readonly<Record<Category, string>> = {
  vegetables: '🥬',
  meatFish: '🐟',
  dryGoods: '🍚',
  household: '🧴',
  baby: '🍼',
  pet: '🐾',
  pharmacy: '💊',
  other: '🛍️',
};

export const SHOPS = ['fairprice', 'shengSiong', 'giant', 'wetMarket', 'mustafa', 'online'] as const;
export type Shop = (typeof SHOPS)[number];

export const SHOP_ICONS: Readonly<Record<Shop, string>> = {
  fairprice: '🏬',
  shengSiong: '🏪',
  giant: '🛒',
  wetMarket: '🐠',
  mustafa: '🏢',
  online: '📦',
};

export const DIET_BADGES = ['halal', 'vegetarian', 'noBeef', 'noPork'] as const;
export type DietBadge = (typeof DIET_BADGES)[number];

export const DIET_ICONS: Readonly<Record<DietBadge, string>> = {
  halal: '☪️',
  vegetarian: '🌱',
  noBeef: '🚫🐄',
  noPork: '🚫🐖',
};

export const UNITS = ['pcs', 'kg', 'g', 'pack', 'bottle', 'can', 'bunch', 'tray', 'box', 'bag'] as const;
export type Unit = (typeof UNITS)[number];

export function isCategory(v: unknown): v is Category {
  return typeof v === 'string' && (CATEGORIES as readonly string[]).includes(v);
}

/** Stable display order of categories: the order shoppers usually walk a SG supermarket. */
export function categoryRank(c: Category): number {
  return CATEGORIES.indexOf(c);
}
