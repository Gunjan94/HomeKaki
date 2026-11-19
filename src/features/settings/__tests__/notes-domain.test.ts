import { canEditNote, noteTextSchema, notesVisibleTo, type PrivateNote } from '../domain/notes';

const note = (id: string, ownerId: string, updatedAt: string): PrivateNote => ({ id, ownerId, text: id, lang: 'id', createdAt: updatedAt, updatedAt });

describe('private notes domain (O3)', () => {
  const notes = [note('a', 'helper', '2026-11-01'), note('b', 'owner', '2026-11-02'), note('c', 'helper', '2026-11-03')];

  it('shows a member only her own notes, newest first', () => {
    expect(notesVisibleTo(notes, 'helper').map((n) => n.id)).toEqual(['c', 'a']);
    expect(notesVisibleTo(notes, 'owner').map((n) => n.id)).toEqual(['b']);
    expect(notesVisibleTo(notes, null)).toEqual([]);
  });

  it('lets only the owner edit', () => {
    expect(canEditNote(notes[0], 'helper')).toBe(true);
    expect(canEditNote(notes[0], 'owner')).toBe(false);
    expect(canEditNote(undefined, 'helper')).toBe(false);
  });

  it('validates note text', () => {
    expect(noteTextSchema.safeParse('  ').success).toBe(false);
    expect(noteTextSchema.safeParse('x'.repeat(2001)).success).toBe(false);
    expect(noteTextSchema.parse('  hi ')).toBe('hi');
  });
});
