import { useCallback, useMemo } from 'react';

import { useT } from '@/core/i18n';
import { dayOfWeek } from '../domain/dates';
import type { RestPattern, RestStatus } from '../domain/types';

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
  return useMemo(() => ({ t, date, status, pattern }), [t, date, status, pattern]);
}

export const STATUS_TONE: Record<RestStatus, 'neutral' | 'success' | 'info' | 'warning'> = {
  work: 'neutral', restFull: 'success', restHalfAm: 'info', restHalfPm: 'info', leave: 'warning',
};

export const STATUS_ICON: Record<RestStatus, string> = {
  work: '🧹', restFull: '🌙', restHalfAm: '🌗', restHalfPm: '🌓', leave: '✈️',
};
