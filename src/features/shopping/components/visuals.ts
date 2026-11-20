import type { Tone } from '@/core/theme/tokens';
import type { IconName } from '@/core/ui';
import type { Category } from '../domain/categories';
import type { StockLevel } from '../domain/items';

export const CATEGORY_LOOK: Readonly<Record<Category, { icon: IconName; tone: Tone }>> = {
  vegetables: { icon: 'leaf', tone: 'success' },
  meatFish: { icon: 'fish', tone: 'coral' },
  dryGoods: { icon: 'package', tone: 'amber' },
  household: { icon: 'sparkle', tone: 'teal' },
  baby: { icon: 'smile', tone: 'sky' },
  pet: { icon: 'paw', tone: 'coral' },
  pharmacy: { icon: 'pill', tone: 'plum' },
  other: { icon: 'cart', tone: 'sand' },
};

export const LEVEL_TONE: Readonly<Record<StockLevel, 'success' | 'warning' | 'danger'>> = {
  full: 'success',
  low: 'warning',
  out: 'danger',
};
