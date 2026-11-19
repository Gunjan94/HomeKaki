import { useMemo } from 'react';

import { useTodayItems as useCareChild } from '@/features/care-child/today';
import { useTodayItems as useCareElderly } from '@/features/care-elderly/today';
import { useTodayItems as useCarePet } from '@/features/care-pet/today';
import { useTodayItems as useCulture } from '@/features/culture/today';
import { useTodayItems as useTasks } from '@/features/tasks/today';
import { sortTodayItems, type TodayItem } from './types';

/** Merge every feature's Today items. Hooks are called in a fixed order (rules of hooks). */
export function useAllTodayItems(): TodayItem[] {
  const a = useTasks();
  const b = useCareElderly();
  const c = useCareChild();
  const d = useCarePet();
  const e = useCulture();
  return useMemo(() => sortTodayItems([...a, ...b, ...c, ...d, ...e]), [a, b, c, d, e]);
}
