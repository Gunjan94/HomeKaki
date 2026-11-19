import { i18n, initI18n } from '@/core/i18n';
import { LANGUAGES } from '@/core/i18n/languages';

import type { Translate } from '../domain/types';
import { formatDay } from '../format';

const tFor = (lang: string): Translate => {
  const fixed = i18n.getFixedT(lang, 'culture');
  return (key, opts) => String(fixed(key, opts ?? {}));
};

beforeAll(() => initI18n('en'));

describe('formatDay', () => {
  it('formats with and without the year', () => {
    expect(formatDay('2026-12-22', tFor('en'))).toBe('Tue 22 Dec');
    expect(formatDay('2026-12-22', tFor('en'), true)).toBe('Tue 22 Dec 2026');
    expect(formatDay('2026-12-22', tFor('zh-Hans'), true)).toBe('2026年12月22日 周二');
  });

  it('uses translated weekday and month names in every language', () => {
    for (const { code } of LANGUAGES) {
      if (code === 'en') continue;
      const out = formatDay('2026-12-22', tFor(code), true);
      expect({ code, out }).toEqual({ code, out: expect.not.stringMatching(/Tue|Dec/) });
      expect(out).toContain('2026');
      expect(out).toContain('22');
    }
  });
});
