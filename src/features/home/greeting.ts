import { ttsTag, type LanguageCode } from '@/core/i18n/languages';

export type DayPart = 'goodMorning' | 'goodAfternoon' | 'goodEvening';

export function dayPart(d: Date): DayPart {
  const h = d.getHours();
  if (h < 12) return 'goodMorning';
  if (h < 18) return 'goodAfternoon';
  return 'goodEvening';
}

/** "Mei Ling (Mum)" → "Mei Ling". */
export function shortName(displayName: string | undefined): string {
  return (displayName ?? '').replace(/\s*\(.*?\)\s*/g, ' ').trim();
}

/** "Friday, 20 November" in the reader's language (falls back to en-SG if Intl lacks the locale). */
export function longDate(d: Date, language: LanguageCode): string {
  const opts: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' };
  try {
    return new Intl.DateTimeFormat(ttsTag(language), opts).format(d);
  } catch {
    return new Intl.DateTimeFormat('en-SG', opts).format(d);
  }
}
