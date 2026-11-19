import { registerTaskCreator, type TaskDraft } from '@/core/contracts/tasks';
import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_HOUSEHOLD_ID, DEMO_IDS } from '@/core/demo/household-seed';
import { selectCurrentMember, useSession } from '@/core/session/session-store';
import { profileToStarterTasks } from '../domain/starter-schedule';
import { DEMO_INVITE_CODE, DEMO_OTP, memberByPhone, useHouseholdStore } from '../store';

const NOW = new Date('2026-11-19T02:00:00.000Z');

describe('household store', () => {
  let created: TaskDraft[];
  beforeEach(() => {
    setClock(() => NOW);
    resetAllStores();
    created = [];
    registerTaskCreator((d) => {
      created = [...created, d];
      return `task_${created.length}`;
    });
  });
  afterAll(() => resetClock());

  it('seeds a pending invite relative to now', () => {
    const [inv] = useHouseholdStore.getState().invites;
    expect(inv).toMatchObject({ code: DEMO_INVITE_CODE, householdId: DEMO_HOUSEHOLD_ID, createdAt: '2026-11-18T02:00:00.000Z' });
    expect(DEMO_OTP).toHaveLength(6);
  });

  it('creates a household with members and starter tasks (A2 + A3)', () => {
    const profile = { name: 'Lim Family', homeType: 'condo' as const, cultures: ['malayMuslim' as const], care: { elderly: false, children: true, pets: false }, restDayOfWeek: 0 };
    const drafts = profileToStarterTasks(profile, { createdBy: 'tmp' });
    const r = useHouseholdStore.getState().createHousehold({
      profile,
      owner: { displayName: 'Aisha', role: 'owner', language: 'ms' },
      members: [{ displayName: 'Maria', role: 'helper', language: 'tl' }],
      starterTasks: drafts,
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const s = useSession.getState();
    expect(s.household).toMatchObject({ id: r.householdId, name: 'Lim Family', care: profile.care, cultures: ['malayMuslim'] });
    expect(s.demoMode).toBe(false);
    expect(s.members.map((m) => m.role)).toEqual(['owner', 'helper']);
    expect(selectCurrentMember(s)?.id).toBe(r.ownerId);
    expect(r.taskIds).toHaveLength(drafts.length);
    expect(created.every((d) => d.createdBy === r.ownerId && d.source === 'starter')).toBe(true);
    expect(useHouseholdStore.getState().invites).toEqual([]);
  });

  it('reports validation errors and changes nothing', () => {
    const before = useSession.getState().household;
    const r = useHouseholdStore.getState().createHousehold({
      profile: { name: '', homeType: 'hdb', cultures: [], care: { elderly: false, children: false, pets: false } },
      owner: { displayName: '', role: 'owner', language: 'en' },
      members: [{ displayName: 'X', role: 'owner', language: 'en' }, { displayName: '', role: 'helper', language: 'en' }],
      starterTasks: [],
    });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors).toMatchObject({ 'profile.name': 'nameRequired', 'owner.displayName': 'nameRequired', 'members.0.role': 'oneOwner', 'members.1.displayName': 'nameRequired' });
    expect(useSession.getState().household).toBe(before);
  });

  it('ignores task ids when the tasks feature is not registered', () => {
    registerTaskCreator(() => null);
    const r = useHouseholdStore.getState().createHousehold({
      profile: { name: 'A', homeType: 'hdb', cultures: [], care: { elderly: false, children: false, pets: false } },
      owner: { displayName: 'B', role: 'owner', language: 'en' },
      members: [],
      starterTasks: profileToStarterTasks({ homeType: 'hdb', cultures: [], care: { elderly: false, children: false, pets: false } }, { createdBy: 'x' }),
    });
    expect(r.ok && r.taskIds).toEqual([]);
  });

  it('creates invites, accepts once, and revokes (A4)', () => {
    const s = useHouseholdStore.getState();
    expect(s.createInvite({ role: 'owner' as never, displayName: 'X' }, DEMO_IDS.owner)).toBeNull();
    const inv = s.createInvite({ role: 'helper', displayName: 'Nur' }, DEMO_IDS.owner)!;
    expect(inv.code).toHaveLength(8);
    expect(useHouseholdStore.getState().invites[0]).toBe(inv);
    const memberId = useHouseholdStore.getState().acceptInvite(inv.code.toLowerCase(), 'id');
    expect(memberId).not.toBeNull();
    const me = selectCurrentMember(useSession.getState());
    expect(me).toMatchObject({ id: memberId, role: 'helper', displayName: 'Nur', language: 'id' });
    expect(useHouseholdStore.getState().lastSignIn?.method).toBe('inviteCode');
    expect(useHouseholdStore.getState().acceptInvite(inv.code, 'id')).toBeNull();
    useHouseholdStore.getState().revokeInvite(inv.code);
    expect(useHouseholdStore.getState().invites.some((i) => i.code === inv.code)).toBe(false);
  });

  it('gives viewers large text when they join', () => {
    const id = useHouseholdStore.getState().acceptInvite(DEMO_INVITE_CODE, 'zh-Hans');
    expect(useSession.getState().members.find((m) => m.id === id)?.largeText).toBe(true);
  });

  it('rejects expired invites', () => {
    setClock(() => new Date('2026-12-30T00:00:00.000Z'));
    expect(useHouseholdStore.getState().acceptInvite(DEMO_INVITE_CODE, 'en')).toBeNull();
  });

  it('cannot create an invite without a household', () => {
    useSession.setState({ household: null });
    expect(useHouseholdStore.getState().createInvite({ role: 'family', displayName: 'A' }, 'm')).toBeNull();
  });

  it('records tour completion once and demo sign-in', () => {
    const s = useHouseholdStore.getState();
    s.completeTour(DEMO_IDS.helper);
    s.completeTour(DEMO_IDS.helper);
    expect(useHouseholdStore.getState().tourCompletedBy).toEqual([DEMO_IDS.helper]);
    s.recordSignIn('phoneOtp', DEMO_IDS.helper);
    expect(useSession.getState().currentMemberId).toBe(DEMO_IDS.helper);
    expect(useHouseholdStore.getState().lastSignIn).toEqual({ method: 'phoneOtp', memberId: DEMO_IDS.helper, at: NOW.toISOString() });
  });

  it('finds a member by phone number', () => {
    const members = useSession.getState().members;
    expect(memberByPhone(members, '8111 2222')?.id).toBe(DEMO_IDS.helper);
    expect(memberByPhone(members, '+65 8111 2222')?.id).toBe(DEMO_IDS.helper);
    expect(memberByPhone(members, '123')).toBeUndefined();
    expect(memberByPhone(members, '99999999')).toBeUndefined();
  });
});
