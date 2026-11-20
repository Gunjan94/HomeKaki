import { z } from 'zod';

import type { IconName } from '@/core/ui/icons/paths';
import { parseWith, type Parsed } from './parse';
import { daysSchema, timeSchema } from './timetable';

export const ROUTINE_KINDS = ['bath', 'homework', 'screenTime', 'bedtime'] as const;
export type RoutineKind = (typeof ROUTINE_KINDS)[number];
export const ROUTINE_ICON: Readonly<Record<RoutineKind, IconName>> = { bath: 'bath', homework: 'pencil', screenTime: 'clock', bedtime: 'moon' };

export const routineSchema = z
  .object({
    childId: z.string().min(1),
    kind: z.enum(ROUTINE_KINDS),
    time: timeSchema,
    daysOfWeek: daysSchema,
    minutes: z.number().int().min(5).max(240).optional(),
  })
  .refine((r) => r.kind !== 'screenTime' || r.minutes !== undefined, { path: ['minutes'] });

export interface Routine extends z.output<typeof routineSchema> {
  readonly id: string;
}

export function parseRoutine(input: unknown): Parsed<z.output<typeof routineSchema>> {
  return parseWith(routineSchema, input);
}

export function routinesForDay(routines: readonly Routine[], childId: string | undefined, dow: number): Routine[] {
  return routines
    .filter((r) => (childId === undefined || r.childId === childId) && r.daysOfWeek.includes(dow))
    .sort((a, b) => a.time.localeCompare(b.time));
}
