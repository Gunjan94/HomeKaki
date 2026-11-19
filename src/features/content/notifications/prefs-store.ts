import { createPersistedStore } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { DEFAULT_PREFS, validatePrefsPatch, type NotificationPrefs } from '../domain/notification-plan';

interface PrefsData {
  readonly byMember: Readonly<Record<string, NotificationPrefs>>;
}
interface PrefsActions {
  /** Each member edits only their own prefs (same rule as the notification_prefs RLS policy). */
  update: (memberId: string, patch: Partial<NotificationPrefs>) => boolean;
  wipeMember: (memberId: string) => void;
}

const seed = (): PrefsData => ({
  byMember: {
    [DEMO_IDS.helper]: { ...DEFAULT_PREFS, reminderLeadMin: 15 },
    [DEMO_IDS.viewer]: { ...DEFAULT_PREFS, familyAlerts: false },
  },
});

export const useNotificationPrefs = createPersistedStore<PrefsData, PrefsActions>('contentNotificationPrefs', seed, (set, get) => ({
  update: (memberId, patch) => {
    const valid = validatePrefsPatch(patch);
    if (!valid || !memberId) return false;
    const current = { ...DEFAULT_PREFS, ...get().byMember[memberId] };
    set({ byMember: { ...get().byMember, [memberId]: { ...current, ...valid } } });
    return true;
  },
  wipeMember: (memberId) => set({ byMember: Object.fromEntries(Object.entries(get().byMember).filter(([id]) => id !== memberId)) }),
}));
