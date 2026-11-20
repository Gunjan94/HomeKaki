import type { TFunction } from 'i18next';

import { ttsTag, type LanguageCode } from '@/core/i18n/languages';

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

export type DayPartKey = 'morning' | 'afternoon' | 'evening' | 'anytime';
export const DAY_PARTS: readonly DayPartKey[] = ['morning', 'afternoon', 'evening', 'anytime'];

/** Timeline group for an "HH:mm" time: before 12:00, before 17:00, later, or untimed. */
export function dayPartOf(time: string | undefined): DayPartKey {
  if (!time) return 'anytime';
  const h = Number(time.slice(0, 2));
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}

export function hhmm(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatDate(d: Date, language: LanguageCode, opts: Intl.DateTimeFormatOptions): string {
  try {
    return new Intl.DateTimeFormat(ttsTag(language), opts).format(d);
  } catch {
    return new Intl.DateTimeFormat('en-SG', opts).format(d);
  }
}

/** "Friday, 20 November" in the reader's language (en-SG when Intl lacks the locale). */
export function longDate(d: Date, language: LanguageCode): string {
  return formatDate(d, language, { weekday: 'long', day: 'numeric', month: 'long' });
}

/** "November 2026" in the reader's language. */
export function monthYear(d: Date, language: LanguageCode): string {
  return formatDate(d, language, { month: 'long', year: 'numeric' });
}
