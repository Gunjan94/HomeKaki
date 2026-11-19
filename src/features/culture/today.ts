import { useMemo } from 'react';

import { todayKey } from '@/core/data/clock';
import type { TodayItem } from '@/core/today/types';

import { buildTodayItems } from './domain/today-items';
import { useCultureT, useEnabledPacks } from './hooks';
import { useCultureStore } from './store';

/** Cultural reminders and upcoming festival prep for the Today screen. */
export function useTodayItems(): readonly TodayItem[] {
  const { t } = useCultureT();
  const packs = useEnabledPacks();
  const overrides = useCultureStore((s) => s.overrides);
  const accepted = useCultureStore((s) => s.accepted);
  const today = todayKey();
  return useMemo(
    () => buildTodayItems({ today, packs, overrides, accepted, t }),
    [today, packs, overrides, accepted, t],
  );
}
