import { LANGUAGES } from '@/core/i18n/languages';

export const languageName = (code: string): string => LANGUAGES.find((l) => l.code === code)?.nativeName ?? code;
