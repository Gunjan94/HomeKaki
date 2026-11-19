import { z } from 'zod';

import { LANGUAGE_CODES, type LanguageCode } from '@/core/i18n/languages';
import { ROLES, type CultureId, type Household, type Member } from '@/core/session/types';

export const CULTURE_IDS = ['chinese', 'malayMuslim', 'indianHindu', 'christian'] as const satisfies readonly CultureId[];
export const HOME_TYPES = ['hdb', 'condo', 'landed'] as const;

const languageSchema = z.enum(LANGUAGE_CODES as unknown as [LanguageCode, ...LanguageCode[]]);

export const careSchema = z.object({ elderly: z.boolean(), children: z.boolean(), pets: z.boolean() });

/** A2 — household profile as entered in the wizard / profile editor. */
export const householdProfileSchema = z.object({
  name: z.string().trim().min(1, 'nameRequired').max(80, 'nameTooLong'),
  homeType: z.enum(HOME_TYPES),
  cultures: z.array(z.enum(CULTURE_IDS)).max(CULTURE_IDS.length).transform((c) => [...new Set(c)]),
  care: careSchema,
  restDayOfWeek: z.number().int().min(0).max(6).optional(),
  address: z.string().trim().max(300).optional(),
});
export type HouseholdProfileInput = z.input<typeof householdProfileSchema>;
export type HouseholdProfile = z.output<typeof householdProfileSchema>;

export const memberDraftSchema = z.object({
  displayName: z.string().trim().min(1, 'nameRequired').max(60, 'nameTooLong'),
  role: z.enum(ROLES as unknown as ['owner', 'coEmployer', 'family', 'helper', 'viewer']),
  language: languageSchema,
  avatarEmoji: z.string().min(1).max(16).default('🙂'),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ]{8,15}$/, 'phoneInvalid')
    .optional(),
});
export type MemberDraftInput = z.input<typeof memberDraftSchema>;
export type MemberDraft = z.output<typeof memberDraftSchema>;

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; errors: Readonly<Record<string, string>> };

function validate<T>(schema: z.ZodType<T>, input: unknown): ValidationResult<T> {
  const r = schema.safeParse(input);
  if (r.success) return { ok: true, value: r.data };
  const errors: Record<string, string> = {};
  for (const issue of r.error.issues) {
    const key = issue.path.join('.') || '_';
    if (!errors[key]) errors[key] = issue.message;
  }
  return { ok: false, errors };
}

export const validateProfile = (input: unknown) => validate(householdProfileSchema, input);
export const validateMemberDraft = (input: unknown) => validate(memberDraftSchema, input);

export function buildHousehold(profile: HouseholdProfile, id: string, createdAt: string): Household {
  return {
    id,
    name: profile.name,
    homeType: profile.homeType,
    cultures: profile.cultures,
    address: profile.address || undefined,
    restDayOfWeek: profile.restDayOfWeek,
    care: profile.care,
    quietHours: { start: '22:00', end: '06:30' },
    createdAt,
  };
}

export function buildMember(draft: MemberDraft, id: string, householdId: string): Member {
  return {
    id,
    householdId,
    displayName: draft.displayName,
    role: draft.role,
    language: draft.language,
    largeText: draft.role === 'viewer',
    avatarEmoji: draft.avatarEmoji,
    phone: draft.phone?.replace(/ /g, '') || undefined,
  };
}

/** Pre-fill the profile editor from an existing household. */
export function profileFromHousehold(h: Household): HouseholdProfile {
  return {
    name: h.name,
    homeType: h.homeType,
    cultures: [...h.cultures],
    care: h.care ?? { elderly: false, children: false, pets: false },
    restDayOfWeek: h.restDayOfWeek,
    address: h.address,
  };
}

export function toggleCulture(list: readonly CultureId[], id: CultureId): CultureId[] {
  return list.includes(id) ? list.filter((c) => c !== id) : [...list, id];
}

export const DEFAULT_AVATAR: Readonly<Record<Member['role'], string>> = {
  owner: '🧑', coEmployer: '🧑', family: '🧒', helper: '🧕', viewer: '👵',
};
