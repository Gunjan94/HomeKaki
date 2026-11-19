import type { LanguageCode } from '@/core/i18n/languages';

/** Translates user-written text. Returns null when it cannot translate (offline / unsupported). */
export interface TranslationProvider {
  readonly name: string;
  translate(text: string, from: LanguageCode, to: LanguageCode): Promise<string | null>;
}
