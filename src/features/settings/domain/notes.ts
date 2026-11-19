import { z } from 'zod';

/** O3 — a helper's private note. Only its owner can ever read or change it. */
export interface PrivateNote {
  readonly id: string;
  readonly ownerId: string;
  readonly text: string;
  readonly lang: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export const noteTextSchema = z.string().trim().min(1, 'noteRequired').max(2000, 'noteTooLong');

export function notesVisibleTo(notes: readonly PrivateNote[], viewerId: string | null | undefined): PrivateNote[] {
  if (!viewerId) return [];
  return notes.filter((n) => n.ownerId === viewerId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function canEditNote(note: PrivateNote | undefined, actorId: string): boolean {
  return !!note && note.ownerId === actorId;
}
