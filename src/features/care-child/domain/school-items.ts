import { z } from 'zod';

import type { IconName } from '@/core/ui/icons/paths';
import { isDateKey, parseWith, type Parsed } from './parse';
import { dayOfWeek } from './time';
import { uniformFor, type TimetableEntry, type Uniform } from './timetable';

export const SCHOOL_ITEM_KINDS = ['libraryBook', 'form', 'item'] as const;
export type SchoolItemKind = (typeof SCHOOL_ITEM_KINDS)[number];
export const SCHOOL_ITEM_ICON: Readonly<Record<SchoolItemKind, IconName>> = { libraryBook: 'list', form: 'note', item: 'package' };

export const schoolItemSchema = z
  .object({
    childId: z.string().min(1),
    kind: z.enum(SCHOOL_ITEM_KINDS),
    text: z.string().trim().min(1).max(120),
    lang: z.string().min(2),
    dueDateKey: z.string().refine(isDateKey).optional(),
    needsParent: z.boolean().optional(),
  })
  .transform((i) => ({ ...i, needsParent: i.needsParent ?? i.kind === 'form' }));

export type SchoolItemStatus = 'open' | 'requested' | 'done';
export interface SchoolItem extends z.output<typeof schoolItemSchema> {
  readonly id: string;
  readonly status: SchoolItemStatus;
}

export function parseSchoolItem(input: unknown): Parsed<z.output<typeof schoolItemSchema>> {
  return parseWith(schoolItemSchema, input);
}

export interface Checklist {
  readonly uniform: Uniform | null;
  readonly items: SchoolItem[];
}

/** MC7 — what to pack for a day: uniform from the timetable + every unfinished item, soonest due first. */
export function checklistFor(childId: string, dateKey: string, timetable: readonly TimetableEntry[], items: readonly SchoolItem[]): Checklist {
  const open = items
    .filter((i) => i.childId === childId && i.status !== 'done')
    .sort((a, b) => (a.dueDateKey ?? '9999').localeCompare(b.dueDateKey ?? '9999'));
  return { uniform: uniformFor(timetable, childId, dayOfWeek(dateKey)), items: open };
}
