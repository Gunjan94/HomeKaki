import type { InboxItem } from '@/core/inbox/types';

const NONE: readonly InboxItem[] = [];

/** "Needs you" items from this feature for the family Home inbox. Phase 2 fills this in. */
export function useInboxItems(): readonly InboxItem[] {
  return NONE;
}
