import { z } from 'zod';

import { toDateKey } from '@/core/data/clock';
import type { IconName } from '@/core/ui/icons/paths';
import { isDateKey, parseWith, type Parsed } from './parse';
import { addDaysKey, dateKeyOf, fromDateKey, isTime } from './time';

export const APPOINTMENT_KINDS = ['doctor', 'vaccination', 'dental'] as const;
export type AppointmentKind = (typeof APPOINTMENT_KINDS)[number];
export const APPOINTMENT_ICON: Readonly<Record<AppointmentKind, IconName>> = { doctor: 'medical', vaccination: 'shield', dental: 'smile' };

export const appointmentInputSchema = z
  .object({
    childId: z.string().min(1),
    kind: z.enum(APPOINTMENT_KINDS),
    text: z.string().trim().min(1).max(120),
    lang: z.string().min(2),
    dateKey: z.string().refine(isDateKey),
    time: z.string().refine(isTime),
    place: z.string().trim().max(80).default(''),
    remindDaysBefore: z.number().int().min(0).max(14).default(1),
  })
  .transform(({ dateKey, time, ...rest }) => {
    const [h, m] = time.split(':').map(Number);
    const d = fromDateKey(dateKey);
    return { ...rest, at: new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m).toISOString() };
  });

export interface Appointment extends z.output<typeof appointmentInputSchema> {
  readonly id: string;
  readonly done: boolean;
}

export function parseAppointment(input: unknown): Parsed<z.output<typeof appointmentInputSchema>> {
  return parseWith(appointmentInputSchema, input);
}

export function upcomingAppointments(list: readonly Appointment[], now: Date): Appointment[] {
  const today = toDateKey(now);
  return list.filter((a) => !a.done && dateKeyOf(a.at) >= today).sort((a, b) => a.at.localeCompare(b.at));
}

/** MC8 — remind from `remindDaysBefore` days ahead through the day itself. */
export function appointmentReminderDue(a: Appointment, now: Date): boolean {
  if (a.done) return false;
  const today = toDateKey(now);
  const day = dateKeyOf(a.at);
  return day >= today && addDaysKey(day, -a.remindDaysBefore) <= today;
}

export function daysUntil(a: Appointment, now: Date): number {
  const ms = fromDateKey(dateKeyOf(a.at)).getTime() - fromDateKey(toDateKey(now)).getTime();
  return Math.round(ms / 86_400_000);
}
