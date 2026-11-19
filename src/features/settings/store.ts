import { now } from '@/core/data/clock';
import { newId } from '@/core/data/ids';
import { createPersistedStore } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { noteTextSchema, type PrivateNote } from './domain/notes';

export interface NotificationPrefs {
  readonly taskReminders: boolean;
  readonly familyAlerts: boolean;
  readonly festivalTips: boolean;
  readonly respectQuietHours: boolean;
}

export const DEFAULT_PREFS: NotificationPrefs = {
  taskReminders: true, familyAlerts: true, festivalTips: true, respectQuietHours: true,
};

/** J5 — "translation unclear" report; the content team mines these to improve templates. */
export interface TranslationFeedback {
  readonly id: string;
  readonly memberId: string;
  readonly text: string;
  readonly lang: string;
  readonly readerLang: string;
  readonly templateId?: string;
  readonly comment?: string;
  readonly createdAt: string;
}

interface SettingsData {
  readonly privateNotes: readonly PrivateNote[];
  readonly notificationPrefs: Readonly<Record<string, NotificationPrefs>>;
  readonly translationFeedback: readonly TranslationFeedback[];
}

interface SettingsActions {
  addNote: (ownerId: string, text: string, lang: string) => string | null;
  updateNote: (actorId: string, id: string, text: string) => boolean;
  deleteNote: (actorId: string, id: string) => boolean;
  setNotificationPref: (memberId: string, key: keyof NotificationPrefs, value: boolean) => void;
  reportUnclearTranslation: (fb: Omit<TranslationFeedback, 'id' | 'createdAt'>) => string;
  wipeMember: (memberId: string) => void;
}

const daysAgo = (d: number) => new Date(now().getTime() - d * 86_400_000).toISOString();

const seed = (): SettingsData => ({
  privateNotes: [
    { id: 'pn_siti_1', ownerId: DEMO_IDS.helper, text: 'Kirim uang ke ibu tanggal 25. Telepon adik hari Minggu.', lang: 'id', createdAt: daysAgo(3), updatedAt: daysAgo(3) },
    { id: 'pn_siti_2', ownerId: DEMO_IDS.helper, text: 'Resep rendang dari Kak Ani: santan 2 gelas, serai 3 batang.', lang: 'id', createdAt: daysAgo(1), updatedAt: daysAgo(1) },
  ],
  notificationPrefs: {},
  translationFeedback: [],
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
  setNotificationPref: (memberId, key, value) => {
    const current = get().notificationPrefs[memberId] ?? DEFAULT_PREFS;
    set({ notificationPrefs: { ...get().notificationPrefs, [memberId]: { ...current, [key]: value } } });
  },
  reportUnclearTranslation: (fb) => {
    const entry: TranslationFeedback = { ...fb, id: newId('tf'), createdAt: now().toISOString() };
    set({ translationFeedback: [entry, ...get().translationFeedback] });
    return entry.id;
  },
  wipeMember: (memberId) => {
    const prefs = Object.fromEntries(Object.entries(get().notificationPrefs).filter(([id]) => id !== memberId));
    set({
      privateNotes: get().privateNotes.filter((n) => n.ownerId !== memberId),
      translationFeedback: get().translationFeedback.filter((f) => f.memberId !== memberId),
      notificationPrefs: prefs,
    });
  },
}));

export function prefsFor(prefs: Readonly<Record<string, NotificationPrefs>>, memberId: string | undefined): NotificationPrefs {
  return (memberId && prefs[memberId]) || DEFAULT_PREFS;
}
