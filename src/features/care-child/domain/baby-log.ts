import { z } from 'zod';

import { parseWith, type Parsed } from './parse';
import { dateKeyOf } from './time';

export const FEVER_C = 38;

export const babyEntrySchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('feed'), ml: z.number().int().min(5).max(400) }),
  z.object({ kind: z.literal('diaper'), wet: z.boolean(), dirty: z.boolean() }).refine((d) => d.wet || d.dirty, { path: ['wet'] }),
  z.object({ kind: z.literal('nap') }),
  z.object({ kind: z.literal('temperature'), celsius: z.number().min(34).max(43) }),
]);

export type BabyEntry = z.output<typeof babyEntrySchema>;
type Base = { readonly id: string; readonly childId: string; readonly by: string; readonly at: string };
export type BabyLog = Base &
  (
    | { readonly kind: 'feed'; readonly ml: number }
    | { readonly kind: 'diaper'; readonly wet: boolean; readonly dirty: boolean }
    | { readonly kind: 'nap'; readonly endAt?: string }
    | { readonly kind: 'temperature'; readonly celsius: number }
  );

export function parseBabyEntry(input: unknown): Parsed<BabyEntry> {
  return parseWith(babyEntrySchema, input);
}

export interface BabyTotals {
  readonly feeds: number;
  readonly feedMl: number;
  readonly wet: number;
  readonly dirty: number;
  readonly naps: number;
  readonly napMinutes: number;
  readonly maxTemperature: number | undefined;
  readonly fever: boolean;
}

/** MC6 — one child's totals for one calendar day; an unfinished nap counts up to `now`. */
export function dailyTotals(logs: readonly BabyLog[], childId: string, dateKey: string, now: Date): BabyTotals {
  const day = logs.filter((l) => l.childId === childId && dateKeyOf(l.at) === dateKey);
  let feeds = 0, feedMl = 0, wet = 0, dirty = 0, naps = 0, napMs = 0;
  let maxTemperature: number | undefined;
  for (const l of day) {
    if (l.kind === 'feed') { feeds += 1; feedMl += l.ml; }
    if (l.kind === 'diaper') { wet += l.wet ? 1 : 0; dirty += l.dirty ? 1 : 0; }
    if (l.kind === 'nap') {
      naps += 1;
      const end = l.endAt ? new Date(l.endAt).getTime() : now.getTime();
      napMs += Math.max(0, end - new Date(l.at).getTime());
    }
    if (l.kind === 'temperature') maxTemperature = Math.max(maxTemperature ?? -Infinity, l.celsius);
  }
  return {
    feeds, feedMl, wet, dirty, naps, napMinutes: Math.round(napMs / 60000), maxTemperature,
    fever: maxTemperature !== undefined && maxTemperature >= FEVER_C,
  };
}

export function openNap(logs: readonly BabyLog[], childId: string): BabyLog | undefined {
  return logs.find((l) => l.childId === childId && l.kind === 'nap' && !l.endAt);
}
