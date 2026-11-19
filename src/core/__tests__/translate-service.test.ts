import { clearTranslationCache, setTranslationProvider, translateText } from '@/core/translate/service';

describe('translateText', () => {
  beforeEach(() => clearTranslationCache());

  it('returns the text unchanged for the same language', async () => {
    expect(await translateText('Mop floor', 'en', 'en')).toBe('Mop floor');
  });

  it('calls the provider once and caches the result', async () => {
    const translate = jest.fn(async () => 'Pel lantai');
    setTranslationProvider({ name: 'mock', translate });
    expect(await translateText('Mop floor', 'en', 'id')).toBe('Pel lantai');
    expect(await translateText('Mop floor', 'en', 'id')).toBe('Pel lantai');
    expect(translate).toHaveBeenCalledTimes(1);
  });

  it('returns null and does not cache when the provider cannot translate', async () => {
    const translate = jest.fn(async () => null);
    setTranslationProvider({ name: 'none', translate });
    expect(await translateText('Hello', 'en', 'my')).toBeNull();
    expect(await translateText('Hello', 'en', 'my')).toBeNull();
    expect(translate).toHaveBeenCalledTimes(2);
  });
});
