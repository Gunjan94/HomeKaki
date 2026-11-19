import { seedHousehold } from '@/core/demo/household-seed';
import {
  buildHousehold, buildMember, profileFromHousehold, toggleCulture, validateMemberDraft, validateProfile,
} from '../domain/profile';

const good = { name: '  Lim Family ', homeType: 'condo', cultures: ['chinese', 'chinese', 'christian'], care: { elderly: true, children: false, pets: true } };

describe('household profile validation (A2)', () => {
  it('accepts and normalises a valid profile', () => {
    const r = validateProfile(good);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.name).toBe('Lim Family');
      expect(r.value.cultures).toEqual(['chinese', 'christian']);
    }
  });

  it('rejects empty names, unknown home types, cultures and bad rest days', () => {
    const r = validateProfile({ ...good, name: ' ', homeType: 'castle', cultures: ['martian'], restDayOfWeek: 9 });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors.name).toBe('nameRequired');
      expect(Object.keys(r.errors)).toEqual(expect.arrayContaining(['name', 'homeType', 'cultures.0', 'restDayOfWeek']));
    }
  });

  it('rejects missing care profile', () => {
    expect(validateProfile({ ...good, care: undefined }).ok).toBe(false);
  });

  it('validates member drafts', () => {
    const ok = validateMemberDraft({ displayName: 'Siti', role: 'helper', language: 'id', phone: '+65 8111 2222' });
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.value.avatarEmoji).toBe('🙂');
    const bad = validateMemberDraft({ displayName: '', role: 'boss', language: 'xx', phone: 'abc' });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(Object.keys(bad.errors).sort()).toEqual(['displayName', 'language', 'phone', 'role']);
  });

  it('builds a household and members', () => {
    const r = validateProfile({ ...good, restDayOfWeek: 0, address: '' });
    if (!r.ok) throw new Error('invalid');
    const h = buildHousehold(r.value, 'hh1', '2026-11-19T00:00:00.000Z');
    expect(h).toMatchObject({ id: 'hh1', name: 'Lim Family', homeType: 'condo', restDayOfWeek: 0, care: good.care, address: undefined });
    const m = validateMemberDraft({ displayName: 'Ah Gong', role: 'viewer', language: 'zh-Hans', avatarEmoji: '👴', phone: '+65 9000 0000' });
    if (!m.ok) throw new Error('invalid');
    expect(buildMember(m.value, 'm1', 'hh1')).toEqual({
      id: 'm1', householdId: 'hh1', displayName: 'Ah Gong', role: 'viewer', language: 'zh-Hans', largeText: true, avatarEmoji: '👴', phone: '+6590000000',
    });
  });

  it('round-trips an existing household into the editor', () => {
    const p = profileFromHousehold(seedHousehold());
    expect(validateProfile(p).ok).toBe(true);
    expect(profileFromHousehold({ ...seedHousehold(), care: undefined }).care).toEqual({ elderly: false, children: false, pets: false });
  });

  it('toggles cultures immutably', () => {
    const list = ['chinese'] as const;
    expect(toggleCulture(list, 'christian')).toEqual(['chinese', 'christian']);
    expect(toggleCulture(list, 'chinese')).toEqual([]);
    expect(list).toEqual(['chinese']);
  });
});
