import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { now, todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { useCurrentMember, useSession } from '@/core/session/session-store';
import { careEnabled } from '@/core/session/types';
import type { TodayItem } from '@/core/today/types';
import { useCareChild } from './store';
import { buildTodayItems } from './today-items';

const EMPTY: readonly TodayItem[] = [];

/** Items this feature contributes to the Today screen. Owned by this feature. */
export function useTodayItems(): readonly TodayItem[] {
  const { t } = useT('careChild');
  const enabled = useSession((s) => careEnabled(s.household, 'children'));
  const me = useCurrentMember();
  const data = useCareChild(
    useShallow((s) => ({
      children: s.children, timetable: s.timetable, checkins: s.checkins, meals: s.meals, routines: s.routines,
      appointments: s.appointments, completions: s.completions, checkIn: s.checkIn, complete: s.complete,
    })),
  );
  const dateKey = todayKey();
  return useMemo(() => {
    if (!enabled) return EMPTY;
    const actor = me ? { id: me.id, role: me.role } : null;
    return buildTodayItems(data, dateKey, now(), (k, v) => t(k, v ?? {}), actor);
  }, [enabled, me, data, dateKey, t]);
}
