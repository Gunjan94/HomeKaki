import { useMemo } from 'react';

import { useCurrentMember } from '@/core/session/session-store';
import type { Actor } from '../store';

const NOBODY: Actor = { id: '', role: 'viewer' };

/** The current member as a store actor; signed-out falls back to read-only. */
export function useActor(): Actor {
  const me = useCurrentMember();
  return useMemo(() => (me ? { id: me.id, role: me.role } : NOBODY), [me]);
}
