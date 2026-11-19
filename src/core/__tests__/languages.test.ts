import { LANGUAGES, isLanguageCode, matchDeviceLanguage, ttsTag } from '@/core/i18n/languages';
import { resources } from '@/core/i18n/resources';

describe('languages', () => {
  it('supports exactly the 10 planned languages', () => {
    expect(LANGUAGES.map((l) => l.code)).toEqual(['en', 'zh-Hans', 'id', 'tl', 'my', 'ms', 'ta', 'si', 'hi', 'km']);
  });
  it('maps device locales', () => {
    expect(matchDeviceLanguage('zh-CN')).toBe('zh-Hans');
    expect(matchDeviceLanguage('fil-PH')).toBe('tl');
    expect(matchDeviceLanguage('id-ID')).toBe('id');
    expect(matchDeviceLanguage('fr-FR')).toBe('en');
    expect(matchDeviceLanguage(undefined)).toBe('en');
  });
  it('validates codes and returns TTS tags', () => {
    expect(isLanguageCode('my')).toBe(true);
    expect(isLanguageCode('xx')).toBe(false);
    expect(ttsTag('tl')).toBe('fil-PH');
  });
  it('has a resource bundle for every language and namespace', () => {
    for (const l of LANGUAGES) {
      expect(resources[l.code]).toBeDefined();
      expect(resources[l.code].common).toBeDefined();
    }
  });
});
