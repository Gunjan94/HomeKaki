import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import { isHelperOff } from '@/core/contracts/rest';
import { now } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { useCurrentMember, useSession } from '@/core/session/session-store';
import { useAllTodayItems } from '@/core/today/registry';
import { planHelperNotifications, prefsFor, type PlannedNotification } from '../domain/notification-plan';
import { makePlanCopy } from './copy';
import { useNotificationPrefs } from './prefs-store';

/** "Now", refreshed whenever the app comes back to the foreground (e.g. on a new day). */
function useForegroundNow(): Date {
  const [at, setAt] = useState(now);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setAt(now());
    });
    return () => sub.remove();
  }, []);
  return at;
}

export function useHelperPlan(): PlannedNotification[] {
  const { t } = useT('content');
  const items = useAllTodayItems();
  const me = useCurrentMember();
  const quietHours = useSession((s) => s.household?.quietHours);
  const byMember = useNotificationPrefs((s) => s.byMember);
  const at = useForegroundNow();
  return useMemo(
    () =>
      planHelperNotifications({
        items,
        now: at,
        quietHours,
        prefs: prefsFor(byMember, me?.id),
        role: me?.role ?? 'viewer',
        isOff: isHelperOff,
        copy: makePlanCopy((key, options) => t(key, options)),
      }),
    [items, quietHours, byMember, me, t, at],
  );
}
