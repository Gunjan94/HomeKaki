import { useCallback, useMemo } from 'react';

import { useT } from '@/core/i18n';
import type { Tone } from '@/core/theme/tokens';
import type { IconName } from '@/core/ui';
import { dayOfWeek } from '../domain/dates';
import type { LeaveType, RestPattern, RestStatus } from '../domain/types';

export function useRestFormat() {
  const { t } = useT('rest');
  const date = useCallback(
    (dateKey: string) => {
      const [, m, d] = dateKey.split('-').map(Number);
      return t('dateFormat', { weekday: t(`weekdays.${dayOfWeek(dateKey)}`), day: d, month: t(`months.${m}`) });
    },
    [t],
  );
  const status = useCallback((s: RestStatus) => t(`status.${s}`), [t]);
  const pattern = useCallback(
    (p: RestPattern | null) => {
      if (!p) return t('settings.none');
      if (p.kind === 'full') return t('settings.fullSummary', { day: t(`weekdays.${p.dayOfWeek}`) });
      const [a, b] = p.halves.map((h) => t('settings.halfLabel', { day: t(`weekdays.${h.dayOfWeek}`), part: t(`settings.${h.part}`) }));
      return t('settings.halfSummary', { a, b });
    },
    [t],
  );
  const range = useCallback(
    (from: string, to: string) => (from === to ? date(from) : t('range', { from: date(from), to: date(to) })),
    [t, date],
  );
  return useMemo(() => ({ t, date, status, pattern, range }), [t, date, status, pattern, range]);
}

export const STATUS_TONE: Record<RestStatus, 'neutral' | 'success' | 'info' | 'warning'> = {
  work: 'neutral', restFull: 'success', restHalfAm: 'info', restHalfPm: 'info', leave: 'warning',
};

export const STATUS_LOOK: Record<RestStatus, { icon: IconName; tone: Tone }> = {
  work: { icon: 'home', tone: 'sand' },
  restFull: { icon: 'rest', tone: 'success' },
  restHalfAm: { icon: 'sun', tone: 'sky' },
  restHalfPm: { icon: 'sunset', tone: 'sky' },
  leave: { icon: 'calendar', tone: 'amber' },
};

export const LEAVE_LOOK: Record<LeaveType, { icon: IconName; tone: Tone }> = {
  annual: { icon: 'sun', tone: 'amber' },
  home: { icon: 'home', tone: 'sky' },
  medical: { icon: 'medical', tone: 'danger' },
  unpaid: { icon: 'calendar', tone: 'sand' },
};
