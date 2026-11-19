import type { LanguageCode } from '@/core/i18n/languages';
import type { TranslationProvider } from './types';

const cache = new Map<string, string>();

const nullProvider: TranslationProvider = {
  name: 'none',
  translate: async () => null,
};

let provider: TranslationProvider = nullProvider;

export function setTranslationProvider(p: TranslationProvider): void {
  provider = p;
}

export function getTranslationProvider(): TranslationProvider {
  return provider;
}

export function cacheKey(text: string, from: LanguageCode, to: LanguageCode): string {
  return `${from}>${to}:${text}`;
}

export function clearTranslationCache(): void {
  cache.clear();
}

/** Translate with an in-memory cache. Same-language or empty text is returned unchanged. */
export async function translateText(
  text: string,
  from: LanguageCode,
  to: LanguageCode,
): Promise<string | null> {
  const trimmed = text.trim();
  if (!trimmed || from === to) return text;
  const key = cacheKey(trimmed, from, to);
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const result = await provider.translate(trimmed, from, to);
  if (result) cache.set(key, result);
  return result;
}
