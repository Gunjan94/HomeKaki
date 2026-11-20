import { ttsTag, type LanguageCode } from '@/core/i18n/languages';

export function formatDateTime(iso: string, lang: string): string {
  return new Date(iso).toLocaleString(lang, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function formatTime(iso: string, lang: string): string {
  return new Date(iso).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' });
}

export function formatDay(iso: string, lang: string): string {
  return new Date(iso).toLocaleDateString(lang, { day: 'numeric', month: 'short' });
}

/** Accepts "36,8" as well as "36.8"; empty or invalid → undefined. */
export function parseNumber(raw: string): number | undefined {
  const s = raw.trim().replace(',', '.');
  if (!s) return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

/** Local "HH:mm" of an ISO timestamp. */
export function toTime(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function greetingKey(d: Date): 'goodMorning' | 'goodAfternoon' | 'goodEvening' {
  const h = d.getHours();
  if (h < 12) return 'goodMorning';
  return h < 18 ? 'goodAfternoon' : 'goodEvening';
}

/** "Mei Ling (Mum)" → "Mei Ling". */
export function shortName(displayName: string | undefined): string {
  return (displayName ?? '').replace(/\s*\(.*?\)\s*/g, ' ').trim();
}

export function longDate(d: Date, language: LanguageCode): string {
  const opts: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' };
  try {
    return new Intl.DateTimeFormat(ttsTag(language), opts).format(d);
  } catch {
    return new Intl.DateTimeFormat('en-SG', opts).format(d);
  }
}
