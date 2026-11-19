import type { TodayItem } from '@/core/today/types';

/** Items this feature contributes to the Today screen. Owned by this feature. */
export function useTodayItems(): readonly TodayItem[] {
  return EMPTY;
}

const EMPTY: readonly TodayItem[] = [];
