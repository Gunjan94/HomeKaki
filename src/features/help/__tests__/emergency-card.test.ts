import { seedHousehold, seedMembers } from '@/core/demo/household-seed';
import type { Member } from '@/core/session/types';
import { buildEmergencyCard, cardToText } from '../domain/emergency-card';

describe('emergency card', () => {
  it('lists employers first, then other members with phones, skipping those without', () => {
    const card = buildEmergencyCard(seedHousehold(), seedMembers(), []);
    expect(card.address).toBe('Blk 123 Tampines Street 11, #08-456, Singapore 521123');
    expect(card.contacts.map((c) => c.name)).toEqual(['Mei Ling (Mum)', 'Wei Jie (Dad)', 'Siti']);
    expect(card.contacts[0]).toMatchObject({ role: 'owner', phone: '+6591234567' });
  });

  it('appends household extra contacts after members', () => {
    const card = buildEmergencyCard(seedHousehold(), seedMembers(), [
      { id: 'c1', householdId: 'hh', label: 'Auntie Lee', phone: '+6590001111', lang: 'en', createdAt: 'x' },
    ]);
    expect(card.contacts.at(-1)).toEqual({ id: 'c1', name: 'Auntie Lee', phone: '+6590001111' });
  });

  it('handles a missing household and address', () => {
    expect(buildEmergencyCard(null, [], [])).toEqual({ householdName: undefined, address: undefined, contacts: [] });
  });

  it('does not mutate its inputs', () => {
    const members: Member[] = seedMembers();
    const snapshot = JSON.stringify(members);
    buildEmergencyCard(seedHousehold(), members, []);
    expect(JSON.stringify(members)).toBe(snapshot);
  });

  it('renders copyable text with address and numbers', () => {
    const card = buildEmergencyCard(seedHousehold(), seedMembers(), []);
    const text = cardToText(card, { address: 'Address', contacts: 'Contacts' });
    expect(text).toBe([
      'Tan Family',
      'Address: Blk 123 Tampines Street 11, #08-456, Singapore 521123',
      'Contacts:',
      'Mei Ling (Mum): +65 9123 4567',
      'Wei Jie (Dad): +65 9876 5432',
      'Siti: +65 8111 2222',
    ].join('\n'));
  });

  it('omits empty sections from copied text', () => {
    expect(cardToText(buildEmergencyCard(null, [], []), { address: 'A', contacts: 'C' })).toBe('');
  });
});
