import { useMemo } from 'react';

import { useCurrentMember, useSession } from '@/core/session/session-store';
import type { RestState } from './domain/schedule';
import { toRestState, useRest, type Actor } from './store';

export function useRestState(): RestState {
  const settings = useRest((s) => s.settings);
  const proposals = useRest((s) => s.proposals);
  const leave = useRest((s) => s.leave);
  const fallback = useSession((s) => s.household?.restDayOfWeek);
  return useMemo(() => toRestState({ settings, proposals, leave }, fallback), [settings, proposals, leave, fallback]);
}

export function useActor(): Actor {
  const me = useCurrentMember();
  return useMemo(() => ({ id: me?.id ?? '', role: me?.role ?? 'viewer' }), [me?.id, me?.role]);
}
