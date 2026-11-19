import { now } from '@/core/data/clock';
import { newId } from '@/core/data/ids';
import { createPersistedStore } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { noteTextSchema, type PrivateNote } from './domain/notes';

interface SettingsData {
  readonly privateNotes: readonly PrivateNote[];
}

interface SettingsActions {
  addNote: (ownerId: string, text: string, lang: string) => string | null;
  updateNote: (actorId: string, id: string, text: string) => boolean;
  deleteNote: (actorId: string, id: string) => boolean;
  wipeMember: (memberId: string) => void;
}

const daysAgo = (d: number) => new Date(now().getTime() - d * 86_400_000).toISOString();

const seed = (): SettingsData => ({
  privateNotes: [
    { id: 'pn_siti_1', ownerId: DEMO_IDS.helper, text: 'Kirim uang ke ibu tanggal 25. Telepon adik hari Minggu.', lang: 'id', createdAt: daysAgo(3), updatedAt: daysAgo(3) },
    { id: 'pn_siti_2', ownerId: DEMO_IDS.helper, text: 'Resep rendang dari Kak Ani: santan 2 gelas, serai 3 batang.', lang: 'id', createdAt: daysAgo(1), updatedAt: daysAgo(1) },
  ],
});

export const useSettingsStore = createPersistedStore<SettingsData, SettingsActions>('settings', seed, (set, get) => ({
  addNote: (ownerId, text, lang) => {
    const parsed = noteTextSchema.safeParse(text);
    if (!parsed.success) return null;
    const at = now().toISOString();
    const note: PrivateNote = { id: newId('pn'), ownerId, text: parsed.data, lang, createdAt: at, updatedAt: at };
    set({ privateNotes: [note, ...get().privateNotes] });
    return note.id;
  },
  updateNote: (actorId, id, text) => {
    const parsed = noteTextSchema.safeParse(text);
    const target = get().privateNotes.find((n) => n.id === id);
    if (!parsed.success || !target || target.ownerId !== actorId) return false;
    const at = now().toISOString();
    set({ privateNotes: get().privateNotes.map((n) => (n.id === id ? { ...n, text: parsed.data, updatedAt: at } : n)) });
    return true;
  },
  deleteNote: (actorId, id) => {
    const target = get().privateNotes.find((n) => n.id === id);
    if (!target || target.ownerId !== actorId) return false;
    set({ privateNotes: get().privateNotes.filter((n) => n.id !== id) });
    return true;
  },
  wipeMember: (memberId) => set({ privateNotes: get().privateNotes.filter((n) => n.ownerId !== memberId) }),
}));
