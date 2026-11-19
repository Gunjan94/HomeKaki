import { format } from 'date-fns';
import { enGB, id, zhCN, type Locale } from 'date-fns/locale';

const LOCALES: Readonly<Record<string, { locale: Locale; pattern: string }>> = {
  'zh-Hans': { locale: zhCN, pattern: 'M月d日 EEE' },
  id: { locale: id, pattern: 'EEE, d MMM' },
};
const FALLBACK = { locale: enGB, pattern: 'EEE d MMM' };

export function formatDay(key: string, lang: string, withYear = false): string {
  const [y, m, d] = key.split('-').map(Number);
  const { locale, pattern } = LOCALES[lang] ?? FALLBACK;
  const full = withYear ? (lang === 'zh-Hans' ? `yyyy年${pattern}` : `${pattern} yyyy`) : pattern;
  return format(new Date(y, m - 1, d), full, { locale });
}
