import { z } from 'zod';

import type { IconName } from '@/core/ui/icons/paths';

export const PET_TYPES = ['dog', 'cat', 'bird', 'fish', 'hamster', 'rabbit', 'other'] as const;
export type PetType = (typeof PET_TYPES)[number];

export const PET_ICONS: Readonly<Record<PetType, IconName>> = {
  dog: 'paw', cat: 'paw', bird: 'paw', fish: 'fish', hamster: 'paw', rabbit: 'paw', other: 'paw',
};

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_KEY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

const trimmed = (max: number) => z.string().trim().max(max);
const required = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) =>
  trimmed(max).transform((v) => (v ? v : undefined)).optional();

export const timeSchema = z.string().regex(TIME);
export const dateKeySchema = z.string().regex(DATE_KEY);
export const langSchema = z.string().min(2).max(10);

/** ISO 11784 pet microchips are 15 digits; older AVS-registered chips can be 9–10. */
export const microchipSchema = z
  .string()
  .trim()
  .regex(/^(\d{9,10}|\d{15})$/)
  .optional()
  .or(z.literal('').transform(() => undefined));

export const petInputSchema = z.object({
  name: required(40),
  type: z.enum(PET_TYPES),
  breed: optionalText(60),
  diet: optionalText(300),
  allergies: z.array(required(60)).max(20).default([]),
  vetClinic: optionalText(100),
  vetPhone: z
    .string()
    .trim()
    .regex(/^\+?[\d\s-]{8,16}$/)
    .optional()
    .or(z.literal('').transform(() => undefined)),
  microchip: microchipSchema,
  lang: langSchema,
});
export type PetInput = z.infer<typeof petInputSchema>;

export const feedingInputSchema = z.object({
  petId: z.string().min(1),
  time: timeSchema,
  food: required(80),
  portion: required(40),
  photoUri: z.string().min(1).optional(),
  lang: langSchema,
});
export type FeedingInput = z.infer<typeof feedingInputSchema>;

export const GROOM_KINDS = ['grooming', 'bath', 'nails'] as const;
export type GroomKind = (typeof GROOM_KINDS)[number];

export const groomingInputSchema = z.object({
  petId: z.string().min(1),
  kind: z.enum(GROOM_KINDS),
  everyWeeks: z.coerce.number().int().min(1).max(52),
  lastDone: dateKeySchema.optional(),
});
export type GroomingInput = z.infer<typeof groomingInputSchema>;

export const MED_KINDS = ['medication', 'vaccination', 'licence'] as const;
export type MedKind = (typeof MED_KINDS)[number];

export const medicationInputSchema = z.object({
  petId: z.string().min(1),
  kind: z.enum(MED_KINDS),
  name: required(80),
  dose: optionalText(60),
  /** 0 = one-off. Monthly heartworm = 30, yearly vaccine / AVS licence = 365. */
  everyDays: z.coerce.number().int().min(0).max(1095),
  nextDue: dateKeySchema,
  lang: langSchema,
});
export type MedicationInput = z.infer<typeof medicationInputSchema>;

export const appointmentInputSchema = z.object({
  petId: z.string().min(1),
  date: dateKeySchema,
  time: timeSchema,
  clinic: required(100),
  reason: required(200),
  lang: langSchema,
});
export type AppointmentInput = z.infer<typeof appointmentInputSchema>;

export const SYMPTOMS = ['vomiting', 'notEating', 'injury', 'diarrhoea', 'lethargy', 'other'] as const;
export type Symptom = (typeof SYMPTOMS)[number];

export const healthNoteInputSchema = z.object({
  petId: z.string().min(1),
  symptom: z.enum(SYMPTOMS),
  text: trimmed(500),
  lang: langSchema,
}).refine((v) => v.symptom !== 'other' || v.text.length > 0, { path: ['text'] });
export type HealthNoteInput = z.infer<typeof healthNoteInputSchema>;

export const supplyInputSchema = z.object({
  name: required(80),
  quantity: optionalText(30),
  lang: langSchema,
});
export type SupplyInput = z.infer<typeof supplyInputSchema>;

/** Split a comma / newline separated list typed by the user. */
export function splitList(raw: string): string[] {
  return raw.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);
}

/** Top-level field names that failed validation, for highlighting form fields. */
export function invalidFields(error: z.ZodError): ReadonlySet<string> {
  return new Set(error.issues.map((i) => String(i.path[0] ?? '')));
}
