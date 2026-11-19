import { z } from 'zod';

import type { Role } from '@/core/session/types';

// No 0/O/1/I/L so the code can be read aloud or typed from a screenshot.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const INVITE_CODE_LENGTH = 8;
export const INVITE_TTL_DAYS = 7;
export const INVITE_ROLES = ['coEmployer', 'family', 'helper', 'viewer'] as const satisfies readonly Role[];
/** Shown in the role picker; the owner role cannot be invited (DB check forbids it too). */
export type InviteRole = (typeof INVITE_ROLES)[number];

export interface Invite {
  readonly code: string;
  readonly householdId: string;
  readonly role: InviteRole;
  readonly displayName: string;
  readonly createdBy: string;
  readonly createdAt: string;
  readonly expiresAt: string;
  readonly acceptedBy?: string;
  readonly acceptedAt?: string;
}

export const inviteDraftSchema = z.object({
  role: z.enum(INVITE_ROLES),
  displayName: z.string().trim().min(1, 'nameRequired').max(60, 'nameTooLong'),
});
export type InviteDraft = z.output<typeof inviteDraftSchema>;

export function generateInviteCode(random: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < INVITE_CODE_LENGTH; i++) code += ALPHABET[Math.floor(random() * ALPHABET.length) % ALPHABET.length];
  return code;
}

export function normalizeCode(input: string): string {
  return input.toUpperCase().replace(/[^0-9A-Z]/g, '');
}

export function isWellFormedCode(input: string): boolean {
  const c = normalizeCode(input);
  return c.length === INVITE_CODE_LENGTH && [...c].every((ch) => ALPHABET.includes(ch));
}

/** Deep link handled by src/app/household/join.tsx. */
export function inviteLink(code: string, scheme = 'homekaki'): string {
  return `${scheme}://household/join?code=${code}`;
}

export function formatCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

export function makeInvite(draft: InviteDraft, opts: { code: string; householdId: string; createdBy: string; now: Date }): Invite {
  const expires = new Date(opts.now.getTime() + INVITE_TTL_DAYS * 86_400_000);
  return {
    code: opts.code,
    householdId: opts.householdId,
    role: draft.role,
    displayName: draft.displayName,
    createdBy: opts.createdBy,
    createdAt: opts.now.toISOString(),
    expiresAt: expires.toISOString(),
  };
}

export type InviteStatus = 'pending' | 'accepted' | 'expired';

export function inviteStatus(invite: Invite, at: Date): InviteStatus {
  if (invite.acceptedAt) return 'accepted';
  return new Date(invite.expiresAt).getTime() <= at.getTime() ? 'expired' : 'pending';
}

export function findUsableInvite(invites: readonly Invite[], input: string, at: Date): Invite | undefined {
  const code = normalizeCode(input);
  return invites.find((i) => i.code === code && inviteStatus(i, at) === 'pending');
}

/** WhatsApp-friendly message; `intro` and `codeLabel` are already localised. */
export function inviteMessage(invite: Invite, intro: string, codeLabel: string): string {
  return `${intro}\n${codeLabel}: ${formatCode(invite.code)}\n${inviteLink(invite.code)}`;
}
