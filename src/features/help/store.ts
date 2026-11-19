import { now } from '@/core/data/clock';
import { newId } from '@/core/data/ids';
import { createPersistedStore } from '@/core/data/persisted-store';
import { DEMO_HOUSEHOLD_ID } from '@/core/demo/household-seed';
import type { Role } from '@/core/session/types';
import {
  canManageEmergencyContacts, parseContactInput, type ContactError, type ContactInput, type EmergencyContact,
} from './domain/contacts';
import type { Nationality } from './domain/directory';

export interface HelpData {
  readonly contacts: readonly EmergencyContact[];
  readonly nationalityByMember: Readonly<Record<string, Nationality>>;
}

export type AddResult = { ok: true } | { ok: false; error: ContactError | 'notAllowed' };

export interface HelpActions {
  addContact: (role: Role, householdId: string, input: ContactInput) => AddResult;
  removeContact: (role: Role, id: string) => void;
  setNationality: (memberId: string, nationality: Nationality) => void;
  contactsFor: (householdId: string) => EmergencyContact[];
  wipeMember: (memberId: string) => void;
}

const DAY_MS = 24 * 3600 * 1000;

const seed = (): HelpData => ({
  contacts: [
    {
      id: 'ec_demo_neighbour', householdId: DEMO_HOUSEHOLD_ID, label: 'Auntie Lee (neighbour #08-458)',
      phone: '+6590001111', note: 'Has a spare key', lang: 'en', createdAt: new Date(now().getTime() - 7 * DAY_MS).toISOString(),
    },
  ],
  nationalityByMember: {},
});

export const useHelpStore = createPersistedStore<HelpData, HelpActions>('help', seed, (set, get) => ({
  addContact: (role, householdId, input) => {
    if (!canManageEmergencyContacts(role)) return { ok: false, error: 'notAllowed' };
    const parsed = parseContactInput(input);
    if (!parsed.ok) return parsed;
    const contact: EmergencyContact = { id: newId('ec'), householdId, ...parsed.value, createdAt: now().toISOString() };
    set({ contacts: [...get().contacts, contact] });
    return { ok: true };
  },
  removeContact: (role, id) => {
    if (!canManageEmergencyContacts(role)) return;
    set({ contacts: get().contacts.filter((c) => c.id !== id) });
  },
  setNationality: (memberId, nationality) =>
    set({ nationalityByMember: { ...get().nationalityByMember, [memberId]: nationality } }),
  contactsFor: (householdId) => get().contacts.filter((c) => c.householdId === householdId),
  wipeMember: (memberId) =>
    set({ nationalityByMember: Object.fromEntries(Object.entries(get().nationalityByMember).filter(([id]) => id !== memberId)) }),
}));
