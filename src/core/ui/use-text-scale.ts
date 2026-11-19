import { useCurrentMember } from '@/core/session/session-store';

/** Large-text mode (Viewer / elderly or anyone who turns it on) scales all app text by 1.3. */
export function useTextScale(): number {
  return useCurrentMember()?.largeText ? 1.3 : 1;
}
