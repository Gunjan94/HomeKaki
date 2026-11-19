import { createPersistedStore } from '@/core/data/persisted-store';
import { DEMO_IDS, seedHousehold, seedMembers } from '@/core/demo/household-seed';
import type { LanguageCode } from '@/core/i18n/languages';
import type { Household, Member, Role } from './types';

export interface SessionData {
  readonly household: Household | null;
  readonly members: readonly Member[];
  readonly currentMemberId: string | null;
  /** Demo mode = local-only data with seed; no backend required. */
  readonly demoMode: boolean;
}

export interface SessionActions {
  switchMember: (memberId: string) => void;
  setLanguage: (memberId: string, language: LanguageCode) => void;
  setLargeText: (memberId: string, largeText: boolean) => void;
  updateHousehold: (patch: Partial<Omit<Household, 'id' | 'createdAt'>>) => void;
  addMember: (member: Member) => void;
  removeMember: (memberId: string) => void;
  startHousehold: (household: Household, owner: Member) => void;
}

export type SessionState = SessionData & SessionActions;

const initial = (): SessionData => ({
  household: seedHousehold(),
  members: seedMembers(),
  currentMemberId: DEMO_IDS.owner,
  demoMode: true,
});

const mapMember = (members: readonly Member[], id: string, fn: (m: Member) => Member) =>
  members.map((m) => (m.id === id ? fn(m) : m));

export const useSession = createPersistedStore<SessionData, SessionActions>('session', initial, (set, get) => ({
  switchMember: (memberId) => {
    if (get().members.some((m) => m.id === memberId)) set({ currentMemberId: memberId });
  },
  setLanguage: (memberId, language) =>
    set({ members: mapMember(get().members, memberId, (m) => ({ ...m, language })) }),
  setLargeText: (memberId, largeText) =>
    set({ members: mapMember(get().members, memberId, (m) => ({ ...m, largeText })) }),
  updateHousehold: (patch) => {
    const hh = get().household;
    if (hh) set({ household: { ...hh, ...patch } });
  },
  addMember: (member) => {
    if (get().members.some((m) => m.id === member.id)) return;
    set({ members: [...get().members, member] });
  },
  removeMember: (memberId) => {
    const target = get().members.find((m) => m.id === memberId);
    if (!target || target.role === 'owner') return; // the owner can never be removed
    set({
      members: get().members.filter((m) => m.id !== memberId),
      currentMemberId: get().currentMemberId === memberId ? null : get().currentMemberId,
    });
  },
  startHousehold: (household, owner) =>
    set({ household, members: [owner], currentMemberId: owner.id, demoMode: false }),
}));

/** Selectors */
export const selectCurrentMember = (s: SessionState): Member | undefined =>
  s.members.find((m) => m.id === s.currentMemberId);

export function useCurrentMember(): Member | undefined {
  return useSession(selectCurrentMember);
}

export function useCurrentRole(): Role {
  return useSession((s) => selectCurrentMember(s)?.role ?? 'viewer');
}

export function memberName(members: readonly Member[], id: string | undefined): string {
  return members.find((m) => m.id === id)?.displayName ?? '—';
}
