import type { Household, Member } from '@/core/session/types';

/** Demo household: a Chinese family in an HDB flat with grandma, a child, a dog and an Indonesian helper. */
export const DEMO_HOUSEHOLD_ID = 'hh_demo_tan';

export const DEMO_IDS = {
  owner: 'm_meiling',
  coEmployer: 'm_weijie',
  family: 'm_ethan',
  viewer: 'm_ahma',
  helper: 'm_siti',
} as const;

export function seedHousehold(): Household {
  return {
    id: DEMO_HOUSEHOLD_ID,
    name: 'Tan Family',
    homeType: 'hdb',
    cultures: ['chinese'],
    address: 'Blk 123 Tampines Street 11, #08-456, Singapore 521123',
    restDayOfWeek: 0,
    care: { elderly: true, children: true, pets: true },
    quietHours: { start: '22:00', end: '06:30' },
    createdAt: '2026-11-01T09:00:00.000Z',
  };
}

export function seedMembers(): Member[] {
  const base = { householdId: DEMO_HOUSEHOLD_ID, largeText: false };
  return [
    { ...base, id: DEMO_IDS.owner, displayName: 'Mei Ling (Mum)', role: 'owner', language: 'en', avatarEmoji: '👩', phone: '+6591234567' },
    { ...base, id: DEMO_IDS.coEmployer, displayName: 'Wei Jie (Dad)', role: 'coEmployer', language: 'zh-Hans', avatarEmoji: '👨', phone: '+6598765432' },
    { ...base, id: DEMO_IDS.family, displayName: 'Ethan', role: 'family', language: 'en', avatarEmoji: '🧑' },
    { ...base, id: DEMO_IDS.viewer, displayName: 'Ah Ma', role: 'viewer', language: 'zh-Hans', avatarEmoji: '👵', largeText: true },
    { ...base, id: DEMO_IDS.helper, displayName: 'Siti', role: 'helper', language: 'id', avatarEmoji: '🧕', phone: '+6581112222' },
  ];
}
