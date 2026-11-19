import { z } from 'zod';

import { parseWith, type Parsed } from './parse';

export const dailyNoteSchema = z
  .object({ text: z.string().trim().max(500), lang: z.string().min(2), photoUri: z.string().min(1).optional() })
  .refine((n) => n.text.length > 0 || !!n.photoUri, { path: ['text'] });

export interface DailyNote extends z.output<typeof dailyNoteSchema> {
  readonly id: string;
  readonly childId: string;
  readonly dateKey: string;
  readonly by: string;
  readonly at: string;
}

export function parseDailyNote(input: unknown): Parsed<z.output<typeof dailyNoteSchema>> {
  return parseWith(dailyNoteSchema, input);
}

/** MC9 — parents can switch daily notes off per child. */
export function canSendDailyNote(child: { readonly dailyNotesEnabled: boolean }): boolean {
  return child.dailyNotesEnabled;
}
