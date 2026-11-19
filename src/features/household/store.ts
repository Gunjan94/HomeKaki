import { now } from '@/core/data/clock';
import { newId } from '@/core/data/ids';
import { createPersistedStore } from '@/core/data/persisted-store';
import { createTask, type TaskDraft } from '@/core/contracts/tasks';
import { DEMO_HOUSEHOLD_ID, DEMO_IDS } from '@/core/demo/household-seed';
import type { LanguageCode } from '@/core/i18n/languages';
import { useSession } from '@/core/session/session-store';
import type { Member } from '@/core/session/types';
import {
  findUsableInvite, generateInviteCode, inviteDraftSchema, makeInvite, type Invite, type InviteDraft,
} from './domain/invite';
import {
  buildHousehold, buildMember, DEFAULT_AVATAR, validateMemberDraft, validateProfile, type MemberDraftInput,
  type HouseholdProfileInput,
} from './domain/profile';

/**
 * A1 — demo sign-in methods. Real auth (Apple / Google / email magic link / phone OTP) lands with
 * Supabase Auth later; for now each method just picks a local demo member.
 */
export type SignInMethod = 'apple' | 'google' | 'email' | 'phoneOtp' | 'inviteCode';

export interface SignInRecord {
  readonly method: SignInMethod;
  readonly memberId: string;
  readonly at: string;
}

interface HouseholdData {
  readonly invites: readonly Invite[];
  readonly tourCompletedBy: readonly string[];
  readonly lastSignIn: SignInRecord | null;
}

export interface CreateHouseholdInput {
  readonly profile: HouseholdProfileInput;
  readonly owner: MemberDraftInput;
  readonly members: readonly MemberDraftInput[];
  /** createdBy is overwritten with the new owner's id. */
  readonly starterTasks: readonly TaskDraft[];
}

export type CreateHouseholdResult =
  | { ok: true; householdId: string; ownerId: string; taskIds: readonly string[] }
  | { ok: false; errors: Readonly<Record<string, string>> };

interface HouseholdActions {
  createHousehold: (input: CreateHouseholdInput) => CreateHouseholdResult;
  createInvite: (draft: InviteDraft, createdBy: string) => Invite | null;
  revokeInvite: (code: string) => void;
  acceptInvite: (code: string, language: LanguageCode) => string | null;
  completeTour: (memberId: string) => void;
  recordSignIn: (method: SignInMethod, memberId: string) => void;
  wipeMember: (memberId: string) => void;
}

export const DEMO_INVITE_CODE = 'TANG2345';

const seed = (): HouseholdData => {
  const created = new Date(now().getTime() - 86_400_000);
  return {
    invites: [
      makeInvite(
        { role: 'viewer', displayName: 'Ah Gong' },
        { code: DEMO_INVITE_CODE, householdId: DEMO_HOUSEHOLD_ID, createdBy: DEMO_IDS.owner, now: created },
      ),
    ],
    tourCompletedBy: [],
    lastSignIn: null,
  };
};

export const useHouseholdStore = createPersistedStore<HouseholdData, HouseholdActions>('household', seed, (set, get) => ({
  createHousehold: (input) => {
    const profile = validateProfile(input.profile);
    const owner = validateMemberDraft({ ...input.owner, role: 'owner' });
    const members = input.members.map((m) => validateMemberDraft(m));
    const errors: Record<string, string> = {};
    if (!profile.ok) Object.entries(profile.errors).forEach(([k, v]) => (errors[`profile.${k}`] = v));
    if (!owner.ok) Object.entries(owner.errors).forEach(([k, v]) => (errors[`owner.${k}`] = v));
    members.forEach((r, i) => {
      if (!r.ok) Object.entries(r.errors).forEach(([k, v]) => (errors[`members.${i}.${k}`] = v));
      else if (r.value.role === 'owner') errors[`members.${i}.role`] = 'oneOwner';
    });
    if (!profile.ok || !owner.ok || Object.keys(errors).length > 0) return { ok: false, errors };

    const householdId = newId('hh');
    const ownerMember = buildMember(owner.value, newId('m'), householdId);
    const session = useSession.getState();
    session.startHousehold(buildHousehold(profile.value, householdId, now().toISOString()), ownerMember);
    for (const r of members) if (r.ok) session.addMember(buildMember(r.value, newId('m'), householdId));
    const taskIds = input.starterTasks
      .map((d) => createTask({ ...d, createdBy: ownerMember.id }))
      .filter((id): id is string => id !== null);
    set({ invites: [], tourCompletedBy: [], lastSignIn: { method: 'email', memberId: ownerMember.id, at: now().toISOString() } });
    return { ok: true, householdId, ownerId: ownerMember.id, taskIds };
  },

  createInvite: (draft, createdBy) => {
    const parsed = inviteDraftSchema.safeParse(draft);
    const household = useSession.getState().household;
    if (!parsed.success || !household) return null;
    const taken = new Set(get().invites.map((i) => i.code));
    let code = generateInviteCode();
    while (taken.has(code)) code = generateInviteCode();
    const invite = makeInvite(parsed.data, { code, householdId: household.id, createdBy, now: now() });
    set({ invites: [invite, ...get().invites] });
    return invite;
  },

  revokeInvite: (code) => set({ invites: get().invites.filter((i) => i.code !== code) }),

  acceptInvite: (code, language) => {
    const invite = findUsableInvite(get().invites, code, now());
    const session = useSession.getState();
    if (!invite || session.household?.id !== invite.householdId) return null;
    const member: Member = {
      id: newId('m'),
      householdId: invite.householdId,
      displayName: invite.displayName,
      role: invite.role,
      language,
      largeText: invite.role === 'viewer',
      avatarEmoji: DEFAULT_AVATAR[invite.role],
    };
    session.addMember(member);
    session.switchMember(member.id);
    const at = now().toISOString();
    set({
      invites: get().invites.map((i) => (i.code === invite.code ? { ...i, acceptedBy: member.id, acceptedAt: at } : i)),
      lastSignIn: { method: 'inviteCode', memberId: member.id, at },
    });
    return member.id;
  },

  completeTour: (memberId) => {
    if (!get().tourCompletedBy.includes(memberId)) set({ tourCompletedBy: [...get().tourCompletedBy, memberId] });
  },

  recordSignIn: (method, memberId) => {
    useSession.getState().switchMember(memberId);
    set({ lastSignIn: { method, memberId, at: now().toISOString() } });
  },

  wipeMember: (memberId) =>
    set({
      tourCompletedBy: get().tourCompletedBy.filter((id) => id !== memberId),
      lastSignIn: get().lastSignIn?.memberId === memberId ? null : get().lastSignIn,
    }),
}));

/** Demo phone-OTP: match the typed number to a member; the code is always shown on screen. */
export const DEMO_OTP = '123456';

export function memberByPhone(members: readonly Member[], phone: string): Member | undefined {
  const digits = phone.replace(/[^0-9]/g, '');
  if (digits.length < 8) return undefined;
  return members.find((m) => m.phone && m.phone.replace(/[^0-9]/g, '').endsWith(digits.slice(-8)));
}
