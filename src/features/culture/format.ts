import type { Translate } from './domain/types';

// Translated names rather than date-fns locales: date-fns has none for Tagalog, Burmese or Sinhala.
export function formatDay(key: string, t: Translate, withYear = false): string {
  const [year, month, day] = key.split('-').map(Number);
  const weekday = t(`date.weekdays.${new Date(Date.UTC(year, month - 1, day)).getUTCDay()}`);
  return t(withYear ? 'date.withYear' : 'date.short', { weekday, day, month: t(`date.months.${month}`), year });
}
