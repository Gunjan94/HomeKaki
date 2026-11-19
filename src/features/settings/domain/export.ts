import type { Household, Member } from '@/core/session/types';

export const STORAGE_PREFIX = 'homekaki:';
export const EXPORT_FORMAT = 'homekaki-export';

/** zustand/persist stores `{ state, version }`; unwrap defensively (bad JSON → null). */
export function parsePersisted(raw: string | null | undefined): unknown {
  if (!raw) return null;
  try {
    const v: unknown = JSON.parse(raw);
    return isRecord(v) && 'state' in v ? v.state : v;
  } catch {
    return null;
  }
}

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Turn `[["homekaki:tasks", "{…}"], …]` into `{ tasks: {…} }`, ignoring other apps' keys. */
export function storesFromEntries(entries: readonly (readonly [string, string | null])[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, raw] of entries) {
    if (!key.startsWith(STORAGE_PREFIX)) continue;
    out[key.slice(STORAGE_PREFIX.length)] = parsePersisted(raw);
  }
  return out;
}

// settings.translationFeedback / settings.notificationPrefs are no longer written, but phones that
// ran an older build still have them persisted, so they stay redacted.
const OWNED_BY_MEMBER: Readonly<Record<string, readonly string[]>> = {
  settings: ['privateNotes', 'translationFeedback'],
  contentFeedback: ['items'],
};
const KEYED_BY_MEMBER: Readonly<Record<string, readonly string[]>> = {
  settings: ['notificationPrefs'],
  contentNotificationPrefs: ['byMember'],
  help: ['nationalityByMember'],
};
const OWNER_FIELDS = ['ownerId', 'memberId', 'reporterId'] as const;

const ownedBy = (item: unknown, memberId: string) =>
  isRecord(item) && OWNER_FIELDS.map((f) => item[f]).find((v) => v !== undefined) === memberId;

/** Other members' private data must never leave the phone in someone else's export. */
export function redactForMember(stores: Record<string, unknown>, memberId: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, state] of Object.entries(stores)) {
    if (!isRecord(state)) {
      out[key] = state;
      continue;
    }
    const copy: Record<string, unknown> = { ...state };
    for (const field of OWNED_BY_MEMBER[key] ?? []) {
      if (!(field in copy)) continue;
      const list = copy[field];
      copy[field] = Array.isArray(list) ? list.filter((x) => ownedBy(x, memberId)) : [];
    }
    for (const field of KEYED_BY_MEMBER[key] ?? []) {
      if (!(field in copy)) continue;
      const map = copy[field];
      copy[field] = isRecord(map) && memberId in map ? { [memberId]: map[memberId] } : {};
    }
    out[key] = copy;
  }
  return out;
}

export interface DataExport {
  readonly format: typeof EXPORT_FORMAT;
  readonly version: 1;
  readonly exportedAt: string;
  readonly member: Pick<Member, 'id' | 'displayName' | 'role' | 'language'> | null;
  readonly householdId: string | null;
  readonly stores: Record<string, unknown>;
}

/** O2 — "export my data" as one JSON document. */
export function buildDataExport(args: {
  stores: Record<string, unknown>;
  member: Member | undefined;
  householdId: string | null;
  exportedAt: Date;
}): DataExport {
  const m = args.member;
  return {
    format: EXPORT_FORMAT,
    version: 1,
    exportedAt: args.exportedAt.toISOString(),
    member: m ? { id: m.id, displayName: m.displayName, role: m.role, language: m.language } : null,
    householdId: args.householdId,
    stores: m ? redactForMember(args.stores, m.id) : {},
  };
}

const LEAVE_FIELD = /leave|rest|swap|off|request|balance/i;
const PERSON_FIELDS = ['helperId', 'memberId', 'requestedBy', 'proposedBy', 'ownerId'] as const;

function belongsTo(item: unknown, helperId: string): boolean {
  if (!isRecord(item)) return false;
  const people = PERSON_FIELDS.filter((f) => typeof item[f] === 'string');
  return people.length === 0 || people.some((f) => item[f] === helperId);
}

/**
 * O4 — read whatever leave data the rest feature persisted, without depending on its shape:
 * every array field that looks leave-related, filtered to this helper.
 */
export function extractLeaveHistory(restState: unknown, helperId: string): Record<string, unknown[]> {
  if (!isRecord(restState)) return {};
  const out: Record<string, unknown[]> = {};
  for (const [field, value] of Object.entries(restState)) {
    if (!LEAVE_FIELD.test(field) || !Array.isArray(value)) continue;
    out[field] = value.filter((item) => belongsTo(item, helperId));
  }
  return out;
}

export interface LeaveHistoryExport {
  readonly format: 'homekaki-leave-history';
  readonly version: 1;
  readonly exportedAt: string;
  readonly helper: { readonly id: string; readonly displayName: string; readonly phone?: string };
  readonly household: { readonly name: string; readonly weeklyRestDay: number | null } | null;
  readonly restDataFound: boolean;
  readonly records: Record<string, unknown[]>;
}

export function buildLeaveHistoryExport(args: {
  helper: Member;
  household: Household | null;
  restState: unknown;
  exportedAt: Date;
}): LeaveHistoryExport {
  return {
    format: 'homekaki-leave-history',
    version: 1,
    exportedAt: args.exportedAt.toISOString(),
    helper: { id: args.helper.id, displayName: args.helper.displayName, phone: args.helper.phone },
    household: args.household ? { name: args.household.name, weeklyRestDay: args.household.restDayOfWeek ?? null } : null,
    restDataFound: isRecord(args.restState),
    records: extractLeaveHistory(args.restState, args.helper.id),
  };
}
