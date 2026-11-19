import { canManageEmergencyContacts, parseContactInput } from '../domain/contacts';

describe('emergency contact input', () => {
  it('accepts a trimmed label and a phone number', () => {
    const r = parseContactInput({ label: '  Auntie Lee (neighbour) ', phone: '+65 9000 1111', note: '' });
    expect(r).toEqual({ ok: true, value: { label: 'Auntie Lee (neighbour)', phone: '+6590001111', note: undefined, lang: 'en' } });
  });

  it('keeps a note when given', () => {
    const r = parseContactInput({ label: 'Clinic', phone: '6123 4567', note: ' Open 8am ' });
    expect(r.ok && r.value.note).toBe('Open 8am');
  });

  it('rejects an empty label', () => {
    expect(parseContactInput({ label: ' ', phone: '91234567' })).toEqual({ ok: false, error: 'labelRequired' });
  });

  it('rejects a bad phone number', () => {
    expect(parseContactInput({ label: 'X', phone: 'abc' })).toEqual({ ok: false, error: 'phoneInvalid' });
    expect(parseContactInput({ label: 'X', phone: '12' })).toEqual({ ok: false, error: 'phoneInvalid' });
  });

  it('rejects a too-long note or label', () => {
    expect(parseContactInput({ label: 'x'.repeat(61), phone: '91234567' })).toEqual({ ok: false, error: 'labelTooLong' });
    expect(parseContactInput({ label: 'x', phone: '91234567', note: 'n'.repeat(201) })).toEqual({ ok: false, error: 'noteTooLong' });
  });

  it('lets only employers manage contacts', () => {
    expect(canManageEmergencyContacts('owner')).toBe(true);
    expect(canManageEmergencyContacts('coEmployer')).toBe(true);
    expect(canManageEmergencyContacts('family')).toBe(false);
    expect(canManageEmergencyContacts('helper')).toBe(false);
    expect(canManageEmergencyContacts('viewer')).toBe(false);
  });
});
