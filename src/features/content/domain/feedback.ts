import { z } from 'zod';

import { isLanguageCode, type LanguageCode } from '@/core/i18n/languages';
import { can } from '@/core/session/permissions';
import type { Role } from '@/core/session/types';

export const MAX_TEXT = 2000;

export interface FeedbackInput {
  readonly originalText: string;
  readonly sourceLang: LanguageCode;
  readonly readerLang: LanguageCode;
  readonly reporterId: string;
  readonly shownText?: string;
  readonly suggestion?: string;
  readonly context?: string;
}

export type FeedbackStatus = 'open' | 'resolved';

export interface TranslationFeedback extends FeedbackInput {
  readonly id: string;
  readonly status: FeedbackStatus;
  readonly createdAt: string;
  readonly resolvedBy?: string;
  readonly resolvedAt?: string;
}

export type FeedbackError = 'required' | 'tooLong' | 'invalid' | 'sameLanguage' | 'duplicate';

const lang = z.custom<LanguageCode>((v) => typeof v === 'string' && isLanguageCode(v), { message: 'invalid' });
const optionalText = z
  .string()
  .trim()
  .max(MAX_TEXT, { message: 'tooLong' })
  .optional()
  .transform((v) => v || undefined);

const feedbackSchema = z
  .object({
    originalText: z.string().trim().min(1, { message: 'required' }).max(MAX_TEXT, { message: 'tooLong' }),
    sourceLang: lang,
    readerLang: lang,
    reporterId: z.string().min(1, { message: 'required' }),
    shownText: optionalText,
    suggestion: optionalText,
    context: z.string().max(80, { message: 'tooLong' }).optional(),
  })
  .refine((d) => d.sourceLang !== d.readerLang, { message: 'sameLanguage' });

const ERRORS: readonly FeedbackError[] = ['required', 'tooLong', 'invalid', 'sameLanguage'];

export function validateFeedback(input: FeedbackInput): { ok: true; value: FeedbackInput } | { ok: false; error: FeedbackError } {
  const r = feedbackSchema.safeParse(input);
  if (r.success) {
    const value = Object.fromEntries(Object.entries(r.data).filter(([, v]) => v !== undefined)) as unknown as FeedbackInput;
    return { ok: true, value };
  }
  const message = r.error.issues[0]?.message as FeedbackError;
  return { ok: false, error: ERRORS.includes(message) ? message : 'invalid' };
}

export function isDuplicateFeedback(list: readonly TranslationFeedback[], input: FeedbackInput): boolean {
  return list.some(
    (f) => f.status === 'open' && f.reporterId === input.reporterId && f.readerLang === input.readerLang && f.originalText === input.originalText.trim(),
  );
}

export function addFeedback(list: readonly TranslationFeedback[], entry: TranslationFeedback): TranslationFeedback[] {
  return [entry, ...list];
}

export function resolveFeedback(list: readonly TranslationFeedback[], id: string, by: string, now: Date): TranslationFeedback[] {
  return list.map((f) => (f.id === id && f.status === 'open' ? { ...f, status: 'resolved', resolvedBy: by, resolvedAt: now.toISOString() } : f));
}

/** Mirrors the translation_feedback RLS policy: employers review everything. */
export function canReviewFeedback(role: Role): boolean {
  return can(role, 'content.reviewFeedback');
}

/** Employers see every report; everyone else sees only their own (same rule as RLS). */
export function visibleFeedback(list: readonly TranslationFeedback[], viewer: { id: string; role: Role }): TranslationFeedback[] {
  return canReviewFeedback(viewer.role) ? [...list] : list.filter((f) => f.reporterId === viewer.id);
}

export function sortForReview(list: readonly TranslationFeedback[]): TranslationFeedback[] {
  return [...list].sort((a, b) => (a.status === b.status ? b.createdAt.localeCompare(a.createdAt) : a.status === 'open' ? -1 : 1));
}
