import { z } from 'zod';

import { isDateKey, isTime } from './dates';
import { addsToShopping, REQUEST_KINDS } from './requests';
import type { RequestKind } from './types';

const dateKey = z.string().refine(isDateKey, 'invalidDate');
const time = z.string().refine(isTime, 'invalidTime');
const text = (max: number) => z.string().trim().min(1, 'required').max(max, 'tooLong');

export const repeatSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('once'), dateKey }),
  z.object({ kind: z.literal('daily') }),
  z.object({ kind: z.literal('weekdays') }),
  z.object({ kind: z.literal('weekly'), daysOfWeek: z.array(z.number().int().min(0).max(6)).min(1, 'pickDay').readonly() }),
  z.object({ kind: z.literal('monthly'), dayOfMonth: z.number().int().min(1).max(31) }),
]);

export const taskInputSchema = z.object({
  title: text(120),
  lang: z.string().min(2),
  icon: z.string().min(1).max(16),
  repeat: repeatSchema,
  startDateKey: dateKey,
  time: time.optional(),
  durationMin: z.number().int().min(5).max(480).default(30),
  steps: z.array(text(120)).max(20).readonly().default([]),
  photoUri: z.string().min(1).optional(),
  proofRequired: z.boolean().default(false),
  assigneeId: z.string().optional(),
  createdBy: z.string().min(1),
  urgent: z.boolean().default(false),
  templateId: z.string().optional(),
  source: z.enum(['manual', 'starter', 'culture', 'careElderly', 'careChild', 'carePet']).default('manual'),
});
export type TaskInput = z.input<typeof taskInputSchema>;
export type ValidTaskInput = z.output<typeof taskInputSchema>;

export const responseSchema = z
  .object({
    status: z.enum(['done', 'cantDo', 'needHelp', 'needItem']),
    reason: z.string().trim().max(300).optional(),
    reasonLang: z.string().optional(),
    itemName: z.string().trim().max(80).optional(),
    proofUri: z.string().min(1).optional(),
  })
  .refine((r) => r.status !== 'cantDo' || !!r.reason, { message: 'reasonRequired', path: ['reason'] })
  .refine((r) => r.status !== 'needItem' || !!r.itemName, { message: 'itemRequired', path: ['itemName'] });
export type ResponseInput = z.input<typeof responseSchema>;

export const commentSchema = z.object({ text: text(500), lang: z.string().min(2) });

/** Shopping list names are capped at 200 characters; longer grocery requests would be dropped there. */
export const SHOPPING_TEXT_MAX = 200;

export const requestInputSchema = z
  .object({
    kind: z.enum(REQUEST_KINDS as [RequestKind, ...RequestKind[]]),
    text: text(300),
    lang: z.string().min(2),
    amountCents: z.number().int().positive().max(1_000_000).optional(),
  })
  .refine((r) => r.kind !== 'needMoney' || r.amountCents !== undefined, { message: 'amountRequired', path: ['amountCents'] })
  .refine((r) => !addsToShopping(r.kind) || r.text.length <= SHOPPING_TEXT_MAX, { message: 'tooLong', path: ['text'] });
export type RequestInput = z.input<typeof requestInputSchema>;

/** First error message key for a failed parse (messages are i18n keys under `errors`). */
const ERROR_KEYS = new Set(['required', 'tooLong', 'invalidDate', 'invalidTime', 'pickDay', 'reasonRequired', 'itemRequired', 'amountRequired']);

export function firstError(error: z.ZodError): string {
  const msg = error.issues[0]?.message;
  return msg && ERROR_KEYS.has(msg) ? msg : 'invalid';
}

/** Parse "12.50" / "12" into cents; null when not a positive amount. */
export function parseAmountCents(s: string): number | null {
  const m = /^\s*(\d{1,5})(?:[.,](\d{1,2}))?\s*$/.exec(s);
  if (!m) return null;
  const cents = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
  return cents > 0 ? cents : null;
}
