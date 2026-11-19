import { z } from 'zod';

import { isValidDateKey, daysInclusive } from './dates';
import { overlapsLeave } from './leave';
import { isOnApprovedLeave, resolveRestStatus, type RestState } from './schedule';
import { LEAVE_TYPES, type LeaveType, type LocalText, type RestPattern, type RestProposal } from './types';

export const MAX_NOTE = 500;
export const MAX_LEAVE_DAYS = 90;

const dateKey = z.string().refine(isValidDateKey);
const dow = z.number().int().min(0).max(6);
const note = z.object({ text: z.string().max(MAX_NOTE), lang: z.string().min(2).max(10) });
const halfDay = z.object({ dayOfWeek: dow, part: z.enum(['am', 'pm']) });

export const restPatternSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('full'), dayOfWeek: dow }),
  z.object({ kind: z.literal('halfDays'), halves: z.tuple([halfDay, halfDay]) })
    .refine((p) => p.halves[0].dayOfWeek !== p.halves[1].dayOfWeek),
]);

export const proposalInputSchema = z
  .object({ date: dateKey, swapTo: dateKey.optional(), note: note.optional() })
  .refine((p) => p.swapTo !== p.date);

export const leaveInputSchema = z.object({
  type: z.enum(LEAVE_TYPES),
  from: dateKey,
  to: dateKey,
  note: note.optional(),
  photoUri: z.string().min(1).max(2000).optional(),
});

export type ProposalInput = z.input<typeof proposalInputSchema>;
export type LeaveInput = z.input<typeof leaveInputSchema>;

export interface ProposalValue {
  readonly date: string;
  readonly swapTo?: string;
  readonly note?: LocalText;
}
export interface LeaveValue {
  readonly type: LeaveType;
  readonly from: string;
  readonly to: string;
  readonly note?: LocalText;
  readonly photoUri?: string;
}

export type ProposalError = 'invalid' | 'pastDate' | 'notRestDay' | 'alreadyRestDay' | 'duplicate' | 'onLeave';
export type LeaveError = 'invalid' | 'endBeforeStart' | 'tooLong' | 'overlap';
export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };

function cleanNote(n: LocalText | undefined): LocalText | undefined {
  const text = n?.text.trim();
  return n && text ? { text, lang: n.lang } : undefined;
}

export function parsePattern(input: unknown): RestPattern | null {
  const r = restPatternSchema.safeParse(input);
  return r.success ? (r.data as RestPattern) : null;
}

export function validateProposal(input: ProposalInput, s: RestState, today: string): Result<ProposalValue, ProposalError> {
  const parsed = proposalInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid' };
  const { date, swapTo } = parsed.data;
  if (date < today || (swapTo !== undefined && swapTo < today)) return { ok: false, error: 'pastDate' };
  const target = swapTo ?? date;
  if (isOnApprovedLeave(date, s.leave) || isOnApprovedLeave(target, s.leave)) return { ok: false, error: 'onLeave' };
  if (swapTo !== undefined && resolveRestStatus(date, s) === 'work') return { ok: false, error: 'notRestDay' };
  if (resolveRestStatus(target, s) !== 'work') return { ok: false, error: 'alreadyRestDay' };
  const collides = (p: RestProposal) => p.date === date || (p.swapTo ?? p.date) === target;
  if (s.proposals.some((p) => p.status === 'pending' && collides(p))) return { ok: false, error: 'duplicate' };
  const n = cleanNote(parsed.data.note);
  return { ok: true, value: { date, ...(swapTo ? { swapTo } : {}), ...(n ? { note: n } : {}) } };
}

export function validateLeave(input: LeaveInput, existing: Parameters<typeof overlapsLeave>[0]): Result<LeaveValue, LeaveError> {
  const parsed = leaveInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'invalid' };
  const { type, from, to, photoUri } = parsed.data;
  if (to < from) return { ok: false, error: 'endBeforeStart' };
  if (daysInclusive(from, to) > MAX_LEAVE_DAYS) return { ok: false, error: 'tooLong' };
  if (overlapsLeave(existing, from, to)) return { ok: false, error: 'overlap' };
  const n = cleanNote(parsed.data.note);
  return { ok: true, value: { type, from, to, ...(n ? { note: n } : {}), ...(photoUri ? { photoUri } : {}) } };
}
