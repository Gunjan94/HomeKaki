import AsyncStorage from '@react-native-async-storage/async-storage';

import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { useSession } from '@/core/session/session-store';
import type { Member } from '@/core/session/types';
import { notesVisibleTo } from '../domain/notes';
import { deleteMyAccount, exportLeaveHistory, exportMyData } from '../services';
import { useTranslationFeedback } from '@/features/content/feedback/store';
import { useNotificationPrefs } from '@/features/content/notifications/prefs-store';
import { useHelpStore } from '@/features/help/store';
import { useHouseholdStore } from '@/features/household/store';
import { useSettingsStore } from '../store';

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

  it('no longer keeps its own copies of notification prefs or translation feedback', () => {
    const s = useSettingsStore.getState() as unknown as Record<string, unknown>;
    expect(s.notificationPrefs).toBeUndefined();
    expect(s.translationFeedback).toBeUndefined();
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

  it('deletes a non-owner account and their data in every store', async () => {
    useHelpStore.getState().setNationality(DEMO_IDS.helper, 'philippines');
    useHelpStore.getState().setNationality(DEMO_IDS.owner, 'india');
    useHouseholdStore.getState().completeTour(DEMO_IDS.helper);
    useHouseholdStore.getState().recordSignIn('phoneOtp', DEMO_IDS.helper);
    expect(useTranslationFeedback.getState().items.some((f) => f.reporterId === DEMO_IDS.helper)).toBe(true);
    expect(useNotificationPrefs.getState().byMember[DEMO_IDS.helper]).toBeDefined();

    expect(await deleteMyAccount(member(DEMO_IDS.helper))).toBe('memberDeleted');
    expect(useSession.getState().members.some((m) => m.id === DEMO_IDS.helper)).toBe(false);
    expect(useSettingsStore.getState().privateNotes).toEqual([]);
    expect(useTranslationFeedback.getState().items.some((f) => f.reporterId === DEMO_IDS.helper)).toBe(false);
    expect(useTranslationFeedback.getState().items.length).toBeGreaterThan(0);
    expect(useNotificationPrefs.getState().byMember[DEMO_IDS.helper]).toBeUndefined();
    expect(useNotificationPrefs.getState().byMember[DEMO_IDS.viewer]).toBeDefined();
    expect(useHelpStore.getState().nationalityByMember).toEqual({ [DEMO_IDS.owner]: 'india' });
    expect(useHouseholdStore.getState().tourCompletedBy).toEqual([]);
    expect(useHouseholdStore.getState().lastSignIn).toBeNull();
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
