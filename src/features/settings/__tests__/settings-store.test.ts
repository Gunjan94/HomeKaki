import AsyncStorage from '@react-native-async-storage/async-storage';

import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { useSession } from '@/core/session/session-store';
import type { Member } from '@/core/session/types';
import { notesVisibleTo } from '../domain/notes';
import { deleteMyAccount, exportLeaveHistory, exportMyData } from '../services';
import { DEFAULT_PREFS, prefsFor, useSettingsStore } from '../store';

const member = (id: string): Member => useSession.getState().members.find((m) => m.id === id)!;

describe('settings store', () => {
  beforeEach(async () => {
    setClock(() => new Date('2026-11-19T02:00:00.000Z'));
    await AsyncStorage.clear();
    resetAllStores();
  });
  afterAll(() => resetClock());

  it('seeds the helper’s private notes relative to now', () => {
    const notes = useSettingsStore.getState().privateNotes;
    expect(notes.length).toBeGreaterThan(0);
    expect(notes.every((n) => n.ownerId === DEMO_IDS.helper)).toBe(true);
    expect(notes[0].createdAt).toBe('2026-11-16T02:00:00.000Z');
    expect(notesVisibleTo(notes, DEMO_IDS.owner)).toEqual([]);
  });

  it('adds, edits and deletes only the owner’s notes', () => {
    const s = useSettingsStore.getState();
    expect(s.addNote(DEMO_IDS.helper, '  ', 'id')).toBeNull();
    const id = s.addNote(DEMO_IDS.helper, 'Beli pulsa', 'id')!;
    expect(useSettingsStore.getState().privateNotes[0]).toMatchObject({ id, text: 'Beli pulsa', ownerId: DEMO_IDS.helper });
    expect(s.updateNote(DEMO_IDS.owner, id, 'hacked')).toBe(false);
    expect(s.deleteNote(DEMO_IDS.owner, id)).toBe(false);
    expect(s.updateNote(DEMO_IDS.helper, id, 'Beli pulsa 20rb')).toBe(true);
    expect(useSettingsStore.getState().privateNotes.find((n) => n.id === id)?.text).toBe('Beli pulsa 20rb');
    expect(s.updateNote(DEMO_IDS.helper, id, '')).toBe(false);
    expect(s.deleteNote(DEMO_IDS.helper, id)).toBe(true);
    expect(useSettingsStore.getState().privateNotes.some((n) => n.id === id)).toBe(false);
  });

  it('stores notification prefs per member', () => {
    expect(prefsFor({}, DEMO_IDS.helper)).toBe(DEFAULT_PREFS);
    useSettingsStore.getState().setNotificationPref(DEMO_IDS.helper, 'festivalTips', false);
    const prefs = useSettingsStore.getState().notificationPrefs;
    expect(prefsFor(prefs, DEMO_IDS.helper)).toEqual({ ...DEFAULT_PREFS, festivalTips: false });
    expect(prefsFor(prefs, DEMO_IDS.owner)).toBe(DEFAULT_PREFS);
  });

  it('stores "translation unclear" feedback (J5)', () => {
    const id = useSettingsStore.getState().reportUnclearTranslation({ memberId: DEMO_IDS.helper, text: 'Wipe the altar', lang: 'en', readerLang: 'id' });
    expect(useSettingsStore.getState().translationFeedback[0]).toMatchObject({ id, readerLang: 'id', createdAt: '2026-11-19T02:00:00.000Z' });
  });

  it('exports my data without other members’ notes', async () => {
    await AsyncStorage.setItem('homekaki:settings', JSON.stringify({ state: useSettingsStore.getState(), version: 1 }));
    await AsyncStorage.setItem('unrelated', 'x');
    const doc = JSON.parse(await exportMyData(member(DEMO_IDS.owner)));
    expect(doc.member.id).toBe(DEMO_IDS.owner);
    expect(doc.stores.settings.privateNotes).toEqual([]);
    expect(doc.stores.unrelated).toBeUndefined();
    const mine = JSON.parse(await exportMyData(member(DEMO_IDS.helper)));
    expect(mine.stores.settings.privateNotes).toHaveLength(2);
  });

  it('deletes a non-owner account and their private data', async () => {
    useSettingsStore.getState().setNotificationPref(DEMO_IDS.helper, 'taskReminders', false);
    expect(await deleteMyAccount(member(DEMO_IDS.helper))).toBe('memberDeleted');
    expect(useSession.getState().members.some((m) => m.id === DEMO_IDS.helper)).toBe(false);
    expect(useSettingsStore.getState().privateNotes).toEqual([]);
    expect(useSettingsStore.getState().notificationPrefs).toEqual({});
  });

  it('wipes everything when the owner deletes the account', async () => {
    await AsyncStorage.setItem('homekaki:tasks', '{}');
    useSession.getState().removeMember(DEMO_IDS.family);
    expect(await deleteMyAccount(member(DEMO_IDS.owner))).toBe('householdDeleted');
    expect(await AsyncStorage.getItem('homekaki:tasks')).toBeNull();
    expect(useSession.getState().members.some((m) => m.id === DEMO_IDS.family)).toBe(true);
  });

  it('exports leave history whether or not the rest store exists', async () => {
    const helper = member(DEMO_IDS.helper);
    expect(JSON.parse(await exportLeaveHistory(helper))).toMatchObject({ restDataFound: false, records: {} });
    await AsyncStorage.setItem('homekaki:rest', JSON.stringify({ state: { leaves: [{ id: 'l1', helperId: helper.id }] }, version: 1 }));
    expect(JSON.parse(await exportLeaveHistory(helper)).records).toEqual({ leaves: [{ id: 'l1', helperId: helper.id }] });
  });
});
