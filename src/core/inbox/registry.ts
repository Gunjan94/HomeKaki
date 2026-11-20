import { useMemo } from 'react';

import { useInboxItems as useCareElderly } from '@/features/care-elderly/inbox';
import { useInboxItems as useRest } from '@/features/rest/inbox';
import { useInboxItems as useShopping } from '@/features/shopping/inbox';
import { useInboxItems as useTasks } from '@/features/tasks/inbox';
import { sortInboxItems, type InboxItem } from './types';

/** Merge every feature's "Needs you" items, most urgent first. Hooks are called in a fixed order. */
export function useAllInboxItems(): InboxItem[] {
  const a = useTasks();
  const b = useShopping();
  const c = useCareElderly();
  const d = useRest();
  return useMemo(() => sortInboxItems([...a, ...b, ...c, ...d]), [a, b, c, d]);
}
