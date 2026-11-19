import AsyncStorage from '@react-native-async-storage/async-storage';

import { now } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { useSession } from '@/core/session/session-store';
import type { Member } from '@/core/session/types';
import { wipeContentMember } from '@/features/content/privacy';
import { useHelpStore } from '@/features/help/store';
import { useHouseholdStore } from '@/features/household/store';
import { buildDataExport, buildLeaveHistoryExport, parsePersisted, STORAGE_PREFIX, storesFromEntries } from './domain/export';
import { useSettingsStore } from './store';

async function homeKakiKeys(): Promise<string[]> {
  const keys = await AsyncStorage.getAllKeys();
  return keys.filter((k) => k.startsWith(STORAGE_PREFIX));
}

/** O2 — every local store, redacted to what belongs to (or is shared with) `member`. */
export async function exportMyData(member: Member | undefined): Promise<string> {
  const entries = await AsyncStorage.multiGet(await homeKakiKeys());
  const doc = buildDataExport({
    stores: storesFromEntries(entries),
    member,
    householdId: useSession.getState().household?.id ?? null,
    exportedAt: now(),
  });
  return JSON.stringify(doc, null, 2);
}

export type DeleteOutcome = 'householdDeleted' | 'memberDeleted';

/**
 * O2 — delete my account. Demo mode: the owner wipes the whole local household (then demo data
 * re-seeds); anyone else is removed with their private data. Server-side deletion arrives with
 * Supabase Auth via `data_export_requests` (kind = 'delete_account').
 */
export async function deleteMyAccount(member: Member): Promise<DeleteOutcome> {
  if (member.role === 'owner') {
    await AsyncStorage.multiRemove(await homeKakiKeys());
    resetAllStores();
    return 'householdDeleted';
  }
  useSettingsStore.getState().wipeMember(member.id);
  wipeContentMember(member.id);
  useHelpStore.getState().wipeMember(member.id);
  useHouseholdStore.getState().wipeMember(member.id);
  useSession.getState().removeMember(member.id);
  return 'memberDeleted';
}

/** O4 — the rest feature may not exist yet; read its persisted store if present. */
export async function exportLeaveHistory(helper: Member): Promise<string> {
  const restState = parsePersisted(await AsyncStorage.getItem(`${STORAGE_PREFIX}rest`));
  const doc = buildLeaveHistoryExport({ helper, household: useSession.getState().household, restState, exportedAt: now() });
  return JSON.stringify(doc, null, 2);
}
