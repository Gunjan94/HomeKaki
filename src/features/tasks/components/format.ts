import type { TFunction } from 'i18next';

import { addDays, dayOfWeek } from '../domain/dates';
import type { TaskRepeat } from '../domain/types';

/** "Today", "Tomorrow" or "Thu 19/11". */
export function formatDay(dateKey: string, today: string, t: TFunction): string {
  if (dateKey === today) return t('common:today');
  if (dateKey === addDays(today, 1)) return t('common:tomorrow');
  const [, m, d] = dateKey.split('-');
  return `${t(`days.${dayOfWeek(dateKey)}`)} ${Number(d)}/${Number(m)}`;
}

export function describeRepeat(repeat: TaskRepeat, today: string, t: TFunction): string {
  switch (repeat.kind) {
    case 'once':
      return t('repeat.onceOn', { date: formatDay(repeat.dateKey, today, t) });
    case 'daily':
      return t('repeat.daily');
    case 'weekdays':
      return t('repeat.weekdays');
    case 'weekly':
      return t('repeat.weeklyOn', { days: [...repeat.daysOfWeek].sort().map((d) => t(`days.${d}`)).join(', ') });
    case 'monthly':
      return t('repeat.monthlyOn', { day: repeat.dayOfMonth });
  }
}

export function formatCents(cents: number): string {
  return `S$${(cents / 100).toFixed(2)}`;
}
