import { z } from 'zod';

import { isDateKey, parseWith, type Parsed } from './parse';

const PHONE = /^\+?\d[\d -]{6,18}\d$/;

export const contactSchema = z.object({
  name: z.string().trim().min(1).max(60),
  relationship: z.string().trim().min(1).max(40),
  phone: z.string().trim().regex(PHONE),
});

export const childProfileSchema = z.object({
  name: z.string().trim().min(1).max(60),
  dateOfBirth: z.string().refine(isDateKey),
  school: z.string().trim().max(80).default(''),
  className: z.string().trim().max(30).default(''),
  allergies: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  diet: z.string().trim().max(200).default(''),
  emergencyContacts: z.array(contactSchema).max(5).default([]),
  pickupAllowList: z.array(contactSchema).max(10).default([]),
  dailyNotesEnabled: z.boolean().default(true),
  avatarEmoji: z.string().min(1).max(8).default('🧒'),
});

export type Contact = z.output<typeof contactSchema>;
export type ChildProfileInput = z.input<typeof childProfileSchema>;
export type ChildProfile = z.output<typeof childProfileSchema>;
export interface Child extends ChildProfile {
  readonly id: string;
}

export function parseChildProfile(input: unknown, todayKey: string): Parsed<ChildProfile> {
  const r = parseWith(childProfileSchema, input);
  if (r.ok && r.value.dateOfBirth > todayKey) return { ok: false, issues: ['dateOfBirth'] };
  return r;
}

export function ageOf(dateOfBirth: string, todayKey: string): { years: number; months: number } {
  const [by, bm, bd] = dateOfBirth.split('-').map(Number);
  const [ty, tm, td] = todayKey.split('-').map(Number);
  const total = (ty - by) * 12 + (tm - bm) - (td < bd ? 1 : 0);
  return { years: Math.floor(total / 12), months: total % 12 };
}

/** Babies & toddlers (under 3) get the baby log. */
export function isBaby(dateOfBirth: string, todayKey: string): boolean {
  return ageOf(dateOfBirth, todayKey).years < 3;
}

const SG_COUNTRY_CODE = '65';
const SG_LOCAL_DIGITS = 8;

/** Full international digits: "+65 8111-2222", "0065 81112222" and local "8111 2222" all give "6581112222". */
export function normalizePhone(raw: string): string {
  const s = raw.trim();
  const d = s.replace(/\D/g, '');
  if (s.startsWith('+')) return d;
  if (d.startsWith('00')) return d.slice(2);
  return d.length === SG_LOCAL_DIGITS ? `${SG_COUNTRY_CODE}${d}` : d;
}

/** Is this person (name or phone) on the child's explicit pick-up allow-list? */
export function findAuthorizedPickup(list: readonly Contact[], nameOrPhone: string): Contact | undefined {
  const q = nameOrPhone.trim().toLowerCase();
  if (!q) return undefined;
  const qp = normalizePhone(q);
  return list.find((c) => c.name.toLowerCase() === q || (qp.length >= SG_LOCAL_DIGITS && normalizePhone(c.phone) === qp));
}

/** "Peanut, egg ,peanut" → ["Peanut", "egg"] */
export function parseList(s: string): string[] {
  const out: string[] = [];
  for (const part of s.split(',').map((p) => p.trim()).filter(Boolean)) {
    if (!out.some((o) => o.toLowerCase() === part.toLowerCase())) out.push(part);
  }
  return out;
}
