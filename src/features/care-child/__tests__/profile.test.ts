import { ageOf, findAuthorizedPickup, isBaby, parseChildProfile, parseList } from '../domain/profile';

const valid = {
  name: 'Chloe',
  dateOfBirth: '2019-03-14',
  school: 'Tampines Primary',
  className: 'P1 Kindness',
  allergies: ['Peanut'],
  diet: 'No beef',
  emergencyContacts: [{ name: 'Mei Ling', relationship: 'Mum', phone: '+65 9123 4567' }],
  pickupAllowList: [
    { name: 'Wei Jie', relationship: 'Dad', phone: '+6598765432' },
    { name: 'Siti', relationship: 'Helper', phone: '8111 2222' },
  ],
};

describe('parseChildProfile (MC1)', () => {
  it('accepts a valid profile and applies defaults', () => {
    const r = parseChildProfile({ name: ' Lucas ', dateOfBirth: '2026-03-01' }, '2026-11-19');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value).toEqual({
      name: 'Lucas', dateOfBirth: '2026-03-01', school: '', className: '', allergies: [], diet: '',
      emergencyContacts: [], pickupAllowList: [], dailyNotesEnabled: true, avatarEmoji: '🧒',
    });
  });

  it('keeps the explicit pick-up allow-list with name, relationship and phone', () => {
    const r = parseChildProfile(valid, '2026-11-19');
    expect(r.ok && r.value.pickupAllowList.map((p) => p.relationship)).toEqual(['Dad', 'Helper']);
  });

  it('rejects a missing name, bad or future date of birth and bad phone numbers', () => {
    const r = parseChildProfile(
      { ...valid, name: ' ', dateOfBirth: '2019-02-30', pickupAllowList: [{ name: 'X', relationship: 'Uncle', phone: 'abc' }] },
      '2026-11-19',
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.issues).toEqual(expect.arrayContaining(['name', 'dateOfBirth', 'pickupAllowList.0.phone']));
    const future = parseChildProfile({ ...valid, dateOfBirth: '2027-01-01' }, '2026-11-19');
    expect(!future.ok && future.issues).toEqual(['dateOfBirth']);
  });

  it('rejects pick-up entries without a relationship', () => {
    const r = parseChildProfile({ ...valid, pickupAllowList: [{ name: 'Bob', relationship: '', phone: '91234567' }] }, '2026-11-19');
    expect(!r.ok && r.issues).toEqual(['pickupAllowList.0.relationship']);
  });
});

describe('ageOf / isBaby', () => {
  it('computes years and months', () => {
    expect(ageOf('2019-03-14', '2026-11-19')).toEqual({ years: 7, months: 8 });
    expect(ageOf('2019-11-20', '2026-11-19')).toEqual({ years: 6, months: 11 });
    expect(ageOf('2026-03-25', '2026-11-19')).toEqual({ years: 0, months: 7 });
  });
  it('treats under-3s as babies/toddlers for the baby log', () => {
    expect(isBaby('2026-03-01', '2026-11-19')).toBe(true);
    expect(isBaby('2019-03-14', '2026-11-19')).toBe(false);
  });
});

describe('findAuthorizedPickup', () => {
  it('matches by phone digits or by name (case-insensitive)', () => {
    expect(findAuthorizedPickup(valid.pickupAllowList, '+65 8111-2222')?.name).toBe('Siti');
    expect(findAuthorizedPickup(valid.pickupAllowList, 'wei jie')?.relationship).toBe('Dad');
  });
  it('returns undefined for anyone not on the allow-list', () => {
    expect(findAuthorizedPickup(valid.pickupAllowList, 'Stranger')).toBeUndefined();
    expect(findAuthorizedPickup(valid.pickupAllowList, '  ')).toBeUndefined();
  });
});

describe('parseList', () => {
  it('splits, trims and de-duplicates comma lists', () => {
    expect(parseList(' Peanut, egg ,, peanut,Shellfish ')).toEqual(['Peanut', 'egg', 'Shellfish']);
  });
});
