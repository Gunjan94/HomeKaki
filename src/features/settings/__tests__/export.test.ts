import { seedHousehold, seedMembers, DEMO_IDS } from '@/core/demo/household-seed';
import {
  buildDataExport, buildLeaveHistoryExport, extractLeaveHistory, parsePersisted, redactForMember, storesFromEntries,
} from '../domain/export';

const helper = seedMembers().find((m) => m.id === DEMO_IDS.helper)!;
const owner = seedMembers().find((m) => m.id === DEMO_IDS.owner)!;
const at = new Date('2026-11-19T02:00:00.000Z');

const settingsState = {
  privateNotes: [
    { id: 'n1', ownerId: DEMO_IDS.helper, text: 'mine' },
    { id: 'n2', ownerId: DEMO_IDS.owner, text: 'owner note' },
  ],
  translationFeedback: [{ id: 'f1', memberId: DEMO_IDS.owner }],
  notificationPrefs: { [DEMO_IDS.helper]: { taskReminders: true }, [DEMO_IDS.owner]: { taskReminders: false } },
};

describe('data export (O2)', () => {
  it('unwraps persisted JSON defensively', () => {
    expect(parsePersisted(JSON.stringify({ state: { a: 1 }, version: 1 }))).toEqual({ a: 1 });
    expect(parsePersisted('[1]')).toEqual([1]);
    expect(parsePersisted('{bad')).toBeNull();
    expect(parsePersisted(null)).toBeNull();
  });

  it('keeps only HomeKaki keys', () => {
    const stores = storesFromEntries([
      ['homekaki:tasks', JSON.stringify({ state: { tasks: [] } })],
      ['other:thing', '{}'],
      ['homekaki:broken', 'nope'],
    ]);
    expect(stores).toEqual({ tasks: { tasks: [] }, broken: null });
  });

  it('never leaks another member’s private notes or prefs', () => {
    const r = redactForMember({ settings: settingsState, tasks: { tasks: [1] }, odd: 3 }, DEMO_IDS.helper) as Record<string, Record<string, unknown>>;
    expect(r.settings.privateNotes).toEqual([{ id: 'n1', ownerId: DEMO_IDS.helper, text: 'mine' }]);
    expect(r.settings.translationFeedback).toEqual([]);
    expect(r.settings.notificationPrefs).toEqual({ [DEMO_IDS.helper]: { taskReminders: true } });
    expect(r.tasks).toEqual({ tasks: [1] });
    expect(r.odd).toBe(3);
    expect(settingsState.privateNotes).toHaveLength(2);
  });

  it('handles missing or malformed fields', () => {
    const r = redactForMember({ settings: { privateNotes: 'x', notificationPrefs: null } }, 'm') as Record<string, Record<string, unknown>>;
    expect(r.settings).toEqual({ privateNotes: [], notificationPrefs: {} });
  });

  it('never leaks other members’ translation reports, notification prefs or nationality', () => {
    const stores = {
      contentFeedback: { items: [{ id: 'fb1', reporterId: DEMO_IDS.helper }, { id: 'fb2', reporterId: DEMO_IDS.viewer }] },
      contentNotificationPrefs: { byMember: { [DEMO_IDS.helper]: { enabled: true }, [DEMO_IDS.viewer]: { enabled: false } } },
      help: { contacts: [{ id: 'ec1' }], nationalityByMember: { [DEMO_IDS.helper]: 'philippines', [DEMO_IDS.owner]: 'singapore' } },
    };
    const r = redactForMember(stores, DEMO_IDS.helper) as Record<string, Record<string, unknown>>;
    expect(r.contentFeedback.items).toEqual([{ id: 'fb1', reporterId: DEMO_IDS.helper }]);
    expect(r.contentNotificationPrefs.byMember).toEqual({ [DEMO_IDS.helper]: { enabled: true } });
    expect(r.help).toEqual({ contacts: [{ id: 'ec1' }], nationalityByMember: { [DEMO_IDS.helper]: 'philippines' } });
  });

  it('builds a full export document for the current member', () => {
    const doc = buildDataExport({ stores: { settings: settingsState }, member: owner, householdId: 'hh', exportedAt: at });
    expect(doc).toMatchObject({ format: 'homekaki-export', version: 1, exportedAt: at.toISOString(), householdId: 'hh' });
    expect(doc.member).toEqual({ id: owner.id, displayName: owner.displayName, role: 'owner', language: 'en' });
    expect((doc.stores.settings as { privateNotes: unknown[] }).privateNotes).toEqual([{ id: 'n2', ownerId: DEMO_IDS.owner, text: 'owner note' }]);
    expect(buildDataExport({ stores: { settings: settingsState }, member: undefined, householdId: null, exportedAt: at }).stores).toEqual({});
  });
});

describe('helper leave history export (O4)', () => {
  const rest = {
    leaves: [
      { id: 'l1', helperId: DEMO_IDS.helper, from: '2026-10-01' },
      { id: 'l2', helperId: 'someone-else' },
      { id: 'l3' },
      'junk',
    ],
    swapRequests: [{ id: 's1', requestedBy: DEMO_IDS.helper }],
    settings: { weekly: 0 },
    tasks: [{ id: 't' }],
  };

  it('extracts leave-like arrays for this helper only', () => {
    expect(extractLeaveHistory(rest, DEMO_IDS.helper)).toEqual({
      leaves: [{ id: 'l1', helperId: DEMO_IDS.helper, from: '2026-10-01' }, { id: 'l3' }],
      swapRequests: [{ id: 's1', requestedBy: DEMO_IDS.helper }],
    });
  });

  it('copes with a missing rest store', () => {
    expect(extractLeaveHistory(null, 'x')).toEqual({});
    const doc = buildLeaveHistoryExport({ helper, household: seedHousehold(), restState: null, exportedAt: at });
    expect(doc).toMatchObject({ restDataFound: false, records: {}, household: { name: 'Tan Family', weeklyRestDay: 0 } });
    expect(doc.helper).toEqual({ id: helper.id, displayName: 'Siti', phone: '+6581112222' });
  });

  it('includes found records and tolerates no household', () => {
    const doc = buildLeaveHistoryExport({ helper, household: null, restState: rest, exportedAt: at });
    expect(doc.restDataFound).toBe(true);
    expect(doc.household).toBeNull();
    expect(Object.keys(doc.records)).toEqual(['leaves', 'swapRequests']);
  });
});
