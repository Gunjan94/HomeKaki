/** The 10 supported UI languages. `tts` is the BCP-47 tag passed to expo-speech. */
export const LANGUAGES = [
  { code: 'en', nativeName: 'English', englishName: 'English', tts: 'en-SG' },
  { code: 'zh-Hans', nativeName: '简体中文', englishName: 'Chinese (Simplified)', tts: 'zh-CN' },
  { code: 'id', nativeName: 'Bahasa Indonesia', englishName: 'Indonesian', tts: 'id-ID' },
  { code: 'tl', nativeName: 'Tagalog', englishName: 'Tagalog / Filipino', tts: 'fil-PH' },
  { code: 'my', nativeName: 'မြန်မာ', englishName: 'Burmese', tts: 'my-MM' },
  { code: 'ms', nativeName: 'Bahasa Melayu', englishName: 'Malay', tts: 'ms-MY' },
  { code: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil', tts: 'ta-IN' },
  { code: 'si', nativeName: 'සිංහල', englishName: 'Sinhala', tts: 'si-LK' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', tts: 'hi-IN' },
  { code: 'km', nativeName: 'ខ្មែរ', englishName: 'Khmer', tts: 'km-KH' },
] as const;

export type LanguageCode = (typeof LANGUAGES)[number]['code'];
export const LANGUAGE_CODES = LANGUAGES.map((l) => l.code) as readonly LanguageCode[];
export const DEFAULT_LANGUAGE: LanguageCode = 'en';

export function isLanguageCode(value: string): value is LanguageCode {
  return (LANGUAGE_CODES as readonly string[]).includes(value);
}

export function ttsTag(code: LanguageCode): string {
  return LANGUAGES.find((l) => l.code === code)?.tts ?? 'en-SG';
}

/** Map a device locale tag (e.g. "zh-CN", "id-ID", "fil") to a supported language. */
export function matchDeviceLanguage(tag: string | undefined | null): LanguageCode {
  if (!tag) return DEFAULT_LANGUAGE;
  const lower = tag.toLowerCase();
  if (lower.startsWith('zh')) return 'zh-Hans';
  if (lower.startsWith('fil')) return 'tl';
  const base = lower.split('-')[0];
  return isLanguageCode(base) ? base : DEFAULT_LANGUAGE;
}
