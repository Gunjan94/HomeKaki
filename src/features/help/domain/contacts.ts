import { z } from 'zod';

import { can } from '@/core/session/permissions';
import type { Role } from '@/core/session/types';
import { normalizePhone } from './phone';

export interface EmergencyContact {
  readonly id: string;
  readonly householdId: string;
  readonly label: string;
  readonly phone: string;
  readonly note?: string;
  /** Language the note is written in, so other members read it translated. */
  readonly lang: string;
  readonly createdAt: string;
}

export interface ContactInput {
  label: string;
  phone: string;
  note?: string;
  /** The author's language; defaults to English when the caller has none. */
  lang?: string;
}

export type ContactError = 'labelRequired' | 'labelTooLong' | 'phoneInvalid' | 'noteTooLong';

const schema = z.object({
  label: z.string().trim().min(1, 'labelRequired').max(60, 'labelTooLong'),
  phone: z.string().transform(normalizePhone).pipe(z.string().regex(/^\+?\d{3,15}$/, 'phoneInvalid')),
  note: z.string().trim().max(200, 'noteTooLong').optional().transform((v) => (v ? v : undefined)),
  lang: z.string().default('en'),
});

export type ParsedContact = z.infer<typeof schema>;

export function parseContactInput(input: ContactInput):
  | { ok: true; value: ParsedContact }
  | { ok: false; error: ContactError } {
  const r = schema.safeParse(input);
  if (r.success) return { ok: true, value: r.data };
  return { ok: false, error: r.error.issues[0].message as ContactError };
}

/** Employers (owner, co-employer) keep the household's extra numbers; everyone can read them. */
export function canManageEmergencyContacts(role: Role): boolean {
  return can(role, 'help.configure');
}
