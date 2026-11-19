import { useEffect, useState } from 'react';

import { isLanguageCode, type LanguageCode } from '@/core/i18n/languages';
import { useCurrentMember } from '@/core/session/session-store';
import { translateText } from './service';

export interface TranslatedText {
  readonly display: string;
  readonly original: string;
  readonly sourceLang: LanguageCode;
  readonly isTranslated: boolean;
  readonly showingOriginal: boolean;
  readonly toggle: () => void;
}

/** Shows user text in the reader's language; original is always one tap away. */
export function useTranslatedText(text: string, sourceLang: string | undefined): TranslatedText {
  const reader = useCurrentMember()?.language ?? 'en';
  const from: LanguageCode = sourceLang && isLanguageCode(sourceLang) ? sourceLang : reader;
  const requestKey = `${from}>${reader}:${text}`;
  const [result, setResult] = useState<{ key: string; value: string | null } | null>(null);
  const [showingOriginal, setShowingOriginal] = useState(false);

  useEffect(() => {
    if (from === reader) return;
    let alive = true;
    translateText(text, from, reader)
      .then((value) => alive && setResult({ key: requestKey, value }))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [text, from, reader, requestKey]);

  // Ignore results that belong to a previous text/language (no synchronous reset needed).
  const translated = result?.key === requestKey ? result.value : null;

  const isTranslated = translated !== null && translated !== text;
  return {
    display: isTranslated && !showingOriginal ? translated : text,
    original: text,
    sourceLang: from,
    isTranslated,
    showingOriginal,
    toggle: () => setShowingOriginal((v) => !v),
  };
}
