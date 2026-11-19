import { useEffect } from 'react';

import { useCurrentMember, useSession } from '@/core/session/session-store';
import { careEnabled } from '@/core/session/types';
import { useCareElderly } from './store';

const CHECK_EVERY_MS = 60_000;

export function useProfile(elderlyId: string) {
  return useCareElderly((s) => s.profiles.find((p) => p.id === elderlyId));
}

export function useElderlyEnabled(): boolean {
  return useSession((s) => careEnabled(s.household, 'elderly'));
}

/** Language new user-written text is stored in. */
export function useWritingLang(): string {
  return useCurrentMember()?.language ?? 'en';
}

/** Raise family alerts for missed doses now and every minute while mounted. */
export function useMissedDoseWatcher(enabled: boolean): void {
  const check = useCareElderly((s) => s.checkMissedDoses);
  useEffect(() => {
    if (!enabled) return;
    check();
    const timer = setInterval(check, CHECK_EVERY_MS);
    return () => clearInterval(timer);
  }, [enabled, check]);
}
