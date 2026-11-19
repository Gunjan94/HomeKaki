import { z } from 'zod';

import { DIETS, FOOD_TIMINGS, INCIDENT_KINDS, MEAL_TAGS, APPOINTMENT_PLACES, READING_KINDS, ROUTINE_KINDS } from './types';

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const PHONE = /^\+?[0-9 ()-]{3,20}$/;

const text = (max: number, key: string) => z.string().trim().min(1, key).max(max, key);
const optionalText = (max: number) =>
  z.string().trim().max(max, 'errors.tooLong').optional().transform((v) => (v ? v : undefined));
const list = z.array(z.string().trim().min(1).max(80)).max(20).default([]);
const phone = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : undefined))
  .refine((v) => v === undefined || PHONE.test(v), 'errors.phone');
const unique = <T>(xs: readonly T[]) => [...new Set(xs)];
const time = z.string().regex(HHMM, 'errors.time');
const lang = z.string().min(2).max(10);

export const profileInputSchema = z.object({
  name: text(60, 'errors.name'),
  lang,
  avatarEmoji: z.string().min(1).max(8).default('👵'),
  memberId: z.string().optional(),
  conditions: list,
  allergies: list,
  diets: z.array(z.enum(DIETS)).default([]).transform(unique),
  dietNote: optionalText(200),
  mobilityAids: list,
  contacts: z
    .object({ doctorName: optionalText(60), doctorPhone: phone, clinicName: optionalText(80), clinicPhone: phone })
    .default({ doctorName: undefined, doctorPhone: undefined, clinicName: undefined, clinicPhone: undefined }),
});
export type ProfileInput = z.input<typeof profileInputSchema>;

const range = z
  .object({ min: z.number().finite().optional(), max: z.number().finite().optional() })
  .refine((r) => r.min === undefined || r.max === undefined || r.min <= r.max, 'errors.range');

export const thresholdsSchema = z.object({ bpSys: range, bpDia: range, sugar: range, temperature: range, weight: range });

export const medicationInputSchema = z.object({
  name: text(60, 'errors.name'),
  lang,
  dose: text(40, 'errors.dose'),
  times: z.array(time).min(1, 'errors.times').max(8, 'errors.times').transform((ts) => unique(ts).sort()),
  food: z.enum(FOOD_TIMINGS),
  photoUri: z.string().optional(),
  stock: z.number().int().min(0, 'errors.stock').max(10_000).optional(),
  unitsPerDose: z.number().positive().max(20).default(1),
  lowAt: z.number().int().min(0).max(1000).optional(),
});
export type MedicationInput = z.input<typeof medicationInputSchema>;

export const mealInputSchema = z
  .object({
    kind: z.enum(['meal', 'fluid']),
    text: text(200, 'errors.text'),
    lang,
    tags: z.array(z.enum(MEAL_TAGS)).default([]),
    amountMl: z.number().int().min(1, 'errors.amount').max(3000, 'errors.amount').optional(),
  })
  .refine((m) => m.kind === 'meal' || m.amountMl !== undefined, { message: 'errors.amount', path: ['amountMl'] });
export type MealInput = z.input<typeof mealInputSchema>;

/** Plausible device values only — guards typos, not a clinical judgement. */
const PLAUSIBLE = {
  bp: [50, 260], bpDia: [30, 160], sugar: [1, 35], temperature: [30, 45], weight: [20, 250],
} as const;
const within = (v: number, [lo, hi]: readonly [number, number]) => v >= lo && v <= hi;

export const readingInputSchema = z
  .object({ kind: z.enum(READING_KINDS), value: z.number().finite(), value2: z.number().finite().optional() })
  .refine(
    (r) => within(r.value, PLAUSIBLE[r.kind]) && (r.kind !== 'bp' || (r.value2 !== undefined && within(r.value2, PLAUSIBLE.bpDia))),
    'errors.reading',
  );
export type ReadingInput = z.input<typeof readingInputSchema>;

export const appointmentInputSchema = z.object({
  place: z.enum(APPOINTMENT_PLACES),
  clinicName: text(80, 'errors.clinic'),
  lang,
  at: z.iso.datetime({ offset: true, error: 'errors.date' }),
  transport: optionalText(200),
  extraItems: z.array(z.string().max(60)).max(10).default([]),
});
export type AppointmentInput = z.input<typeof appointmentInputSchema>;

export const routineInputSchema = z.object({
  kind: z.enum(ROUTINE_KINDS),
  time: time.optional(),
  note: optionalText(200),
  lang,
  photoUri: z.string().optional(),
});
export type RoutineInput = z.input<typeof routineInputSchema>;

const face = z.union([z.literal(1), z.literal(2), z.literal(3)]).optional();
export const wellbeingInputSchema = z
  .object({
    mood: face,
    sleep: face,
    appetite: face,
    incident: z.object({ kind: z.enum(INCIDENT_KINDS), note: z.string().trim().max(300), lang }).optional(),
  })
  .refine((w) => w.mood || w.sleep || w.appetite || w.incident, 'errors.wellbeing');
export type WellbeingInput = z.input<typeof wellbeingInputSchema>;

export function parseList(raw: string): string[] {
  return raw.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
}

/** The i18n key of the first validation problem (under careElderly:errors.*). */
export function firstErrorKey(result: { success: boolean; error?: { issues: readonly { message: string }[] } }): string | undefined {
  if (result.success) return undefined;
  const msg = result.error?.issues[0]?.message ?? '';
  return msg.startsWith('errors.') ? msg : 'errors.invalid';
}
