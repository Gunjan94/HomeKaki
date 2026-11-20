import { z } from 'zod';

import type { TaskDraft } from '@/core/contracts/tasks';
import type { IconName } from '@/core/ui/icons/paths';
import { parseWith, type Parsed } from './parse';
import { isTime, uniqueSortedDays } from './time';

/** `pe` marks PE lessons: it drives the uniform checklist (MC7) and creates no task. */
export const TIMETABLE_KINDS = ['schoolBus', 'dropOff', 'pickUp', 'tuition', 'cca', 'enrichment', 'pe'] as const;
export type TimetableKind = (typeof TIMETABLE_KINDS)[number];

export const TIMETABLE_ICON: Readonly<Record<TimetableKind, IconName>> = {
  schoolBus: 'school', dropOff: 'school', pickUp: 'pin', tuition: 'note', cca: 'flag', enrichment: 'sparkle', pe: 'shirt',
};

/** Task drafts carry an emoji: the tasks contract renders `icon` as text. */
export const TIMETABLE_TASK_EMOJI: Readonly<Record<TimetableKind, string>> = {
  schoolBus: '🚌', dropOff: '🏫', pickUp: '🎒', tuition: '📚', cca: '⚽', enrichment: '🎨', pe: '👟',
};

const SCHOOL_DAY_KINDS: readonly TimetableKind[] = ['schoolBus', 'dropOff', 'pickUp'];

export const daysSchema = z.array(z.number().int().min(0).max(6)).min(1).transform(uniqueSortedDays);
export const timeSchema = z.string().refine(isTime);

export const timetableEntrySchema = z.object({
  childId: z.string().min(1),
  kind: z.enum(TIMETABLE_KINDS),
  label: z.string().trim().max(60).default(''),
  labelLang: z.string().min(2).default('en'),
  daysOfWeek: daysSchema,
  time: timeSchema,
  place: z.string().trim().max(80).default(''),
});

export type TimetableEntryInput = z.input<typeof timetableEntrySchema>;
export interface TimetableEntry extends z.output<typeof timetableEntrySchema> {
  readonly id: string;
}

export function parseTimetableEntry(input: unknown): Parsed<z.output<typeof timetableEntrySchema>> {
  return parseWith(timetableEntrySchema, input);
}

export interface TaskLabels {
  readonly lang: string;
  readonly createdBy: string;
  readonly kindLabel: (kind: TimetableKind) => string;
}

export function timetableTemplateId(entryId: string): string {
  return `careChild:timetable:${entryId}`;
}

/** MC2 — each timetable entry becomes a weekly task on its days at its time (pick-up/drop-off/bus are MC3 check-ins instead). */
export function timetableToTaskDrafts(
  child: { readonly id: string; readonly name: string },
  entries: readonly TimetableEntry[],
  labels: TaskLabels,
): TaskDraft[] {
  return entries
    .filter((e) => e.childId === child.id && e.kind !== 'pe' && checkinKindFor(e.kind) === null) // check-ins already show on Today (MC3)
    .map((e) => {
      const custom = e.label.trim();
      return {
        title: `${child.name}: ${custom || labels.kindLabel(e.kind)}`,
        lang: custom ? e.labelLang : labels.lang,
        icon: TIMETABLE_TASK_EMOJI[e.kind],
        repeat: { kind: 'weekly', daysOfWeek: uniqueSortedDays(e.daysOfWeek) },
        time: e.time,
        ...(e.place ? { steps: [e.place] } : {}),
        templateId: timetableTemplateId(e.id),
        createdBy: labels.createdBy,
        source: 'careChild',
      };
    });
}

export function entriesForDay(entries: readonly TimetableEntry[], childId: string | undefined, dow: number): TimetableEntry[] {
  return entries
    .filter((e) => (childId === undefined || e.childId === childId) && e.daysOfWeek.includes(dow))
    .sort((a, b) => a.time.localeCompare(b.time));
}

export type Uniform = 'pe' | 'school';

/** MC7 — PE attire on PE days, school uniform on other school days, nothing otherwise. */
export function uniformFor(entries: readonly TimetableEntry[], childId: string, dow: number): Uniform | null {
  const today = entriesForDay(entries, childId, dow);
  if (today.some((e) => e.kind === 'pe')) return 'pe';
  if (today.some((e) => SCHOOL_DAY_KINDS.includes(e.kind))) return 'school';
  return null;
}

/** Transport entries are confirmed by a check-in (MC3) rather than a plain tick. */
export function checkinKindFor(kind: TimetableKind): 'pickedUp' | 'droppedOff' | null {
  if (kind === 'pickUp') return 'pickedUp';
  if (kind === 'dropOff' || kind === 'schoolBus') return 'droppedOff';
  return null;
}
