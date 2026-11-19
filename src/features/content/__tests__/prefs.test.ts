import { DEFAULT_PREFS, prefsFor, validatePrefsPatch } from '../domain/notification-plan';

describe('notification prefs', () => {
  it('falls back to defaults for members without prefs', () => {
    expect(prefsFor({}, 'm1')).toEqual(DEFAULT_PREFS);
    expect(prefsFor({ m1: { ...DEFAULT_PREFS, enabled: false } }, 'm1').enabled).toBe(false);
    expect(prefsFor({}, undefined)).toEqual(DEFAULT_PREFS);
  });

  it('validates patches', () => {
    expect(validatePrefsPatch({ digestTime: '07:30', reminderLeadMin: 15 })).toEqual({ digestTime: '07:30', reminderLeadMin: 15 });
    expect(validatePrefsPatch({ digestTime: '7.30' })).toBeNull();
    expect(validatePrefsPatch({ reminderLeadMin: 500 })).toBeNull();
    expect(validatePrefsPatch({ enabled: 'yes' })).toBeNull();
  });
});
