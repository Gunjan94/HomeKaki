import { helperRestStatus, isHelperOff } from '@/core/contracts/rest';
import { useAlerts } from '@/core/alerts/store';
import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { register } from '../register';
import { useRest, type Actor } from '../store';

const owner: Actor = { id: DEMO_IDS.owner, role: 'owner' };
const co: Actor = { id: DEMO_IDS.coEmployer, role: 'coEmployer' };
const helper: Actor = { id: DEMO_IDS.helper, role: 'helper' };
const viewer: Actor = { id: DEMO_IDS.viewer, role: 'viewer' };
const family: Actor = { id: DEMO_IDS.family, role: 'family' };

// Thursday 19 Nov 2026, 10:00 SGT
const NOW = new Date(2026, 10, 19, 10, 0, 0);

beforeAll(() => initI18n('en'));
beforeEach(() => {
  setClock(() => NOW);
  resetAllStores();
});
afterAll(() => resetClock());

const rest = () => useRest.getState();
const alerts = () => useAlerts.getState().alerts;

describe('rest seed', () => {
  it('seeds a Sunday rest day, an approved swap, a pending swap and leave relative to today', () => {
    const s = rest();
    expect(s.settings.pattern).toEqual({ kind: 'full', dayOfWeek: 0 });
    expect(s.proposals.map((p) => [p.date, p.swapTo, p.status])).toEqual([
      ['2026-11-22', '2026-11-21', 'approved'],
      ['2026-11-29', '2026-12-02', 'pending'],
    ]);
    expect(s.leave.find((l) => l.type === 'home')).toMatchObject({ from: '2026-12-14', to: '2026-12-27', status: 'approved' });
    expect(s.leave.find((l) => l.type === 'medical')).toMatchObject({ from: '2026-11-07', to: '2026-11-07' });
  });
});

describe('setPattern (F1)', () => {
  it('lets the owner set a full day and syncs household.restDayOfWeek', () => {
    expect(rest().setPattern({ kind: 'full', dayOfWeek: 6 }, owner)).toBe(true);
    expect(rest().settings).toMatchObject({ pattern: { kind: 'full', dayOfWeek: 6 }, updatedBy: owner.id });
    expect(useSession.getState().household?.restDayOfWeek).toBe(6);
  });

  it('clears the household full rest day when two half days are chosen', () => {
    const halves = { kind: 'halfDays', halves: [{ dayOfWeek: 3, part: 'pm' }, { dayOfWeek: 0, part: 'am' }] } as const;
    expect(rest().setPattern(halves, owner)).toBe(true);
    expect(useSession.getState().household?.restDayOfWeek).toBeUndefined();
  });

  it('refuses roles without rest.configure and invalid patterns', () => {
    expect(rest().setPattern({ kind: 'full', dayOfWeek: 6 }, helper)).toBe(false);
    expect(rest().setPattern({ kind: 'full', dayOfWeek: 6 }, co)).toBe(false);
    expect(rest().setPattern({ kind: 'full', dayOfWeek: 9 }, owner)).toBe(false);
    expect(useSession.getState().household?.restDayOfWeek).toBe(0);
  });
});

describe('proposals (F4)', () => {
  it('lets the helper propose a swap and notifies the family', () => {
    const r = rest().propose({ date: '2026-12-06', swapTo: '2026-12-08', note: { text: 'Ke gereja', lang: 'id' } }, helper);
    expect(r.ok).toBe(true);
    expect(rest().proposals[0]).toMatchObject({ date: '2026-12-06', swapTo: '2026-12-08', status: 'pending', proposedBy: helper.id });
    expect(alerts()[0]).toMatchObject({ source: 'rest', fromMemberId: helper.id, title: 'Siti proposed a rest-day change' });
  });

  it('forbids non-helpers from proposing and returns validation errors', () => {
    expect(rest().propose({ date: '2026-12-06', swapTo: '2026-12-08' }, owner)).toEqual({ ok: false, error: 'forbidden' });
    expect(rest().propose({ date: '2026-11-29', swapTo: '2026-12-01' }, helper)).toEqual({ ok: false, error: 'duplicate' });
    expect(alerts()).toHaveLength(0);
  });

  it('lets an employer approve, which moves the rest day via the registered checker', () => {
    register();
    const id = rest().proposals.find((p) => p.status === 'pending')!.id;
    expect(helperRestStatus('2026-12-02')).toBe('work');
    expect(rest().decideProposal(id, 'approved', co)).toEqual({ ok: true, value: id });
    expect(rest().proposals.find((p) => p.id === id)).toMatchObject({ status: 'approved', decidedBy: co.id });
    expect(helperRestStatus('2026-12-02')).toBe('restFull');
    expect(isHelperOff('2026-11-29')).toBe(false);
    expect(alerts()[0].title).toBe('Rest-day change approved');
    expect(rest().decideProposal(id, 'declined', owner)).toEqual({ ok: false, error: 'notPending' });
  });

  it('does not let the helper, family or viewer approve', () => {
    const id = rest().proposals.find((p) => p.status === 'pending')!.id;
    for (const a of [helper, family, viewer]) expect(rest().decideProposal(id, 'approved', a)).toEqual({ ok: false, error: 'forbidden' });
    expect(rest().decideProposal('missing', 'approved', owner)).toEqual({ ok: false, error: 'notPending' });
  });

  const pendingId = () => rest().proposals.find((p) => p.status === 'pending')!.id;
  const statusOf = (id: string) => rest().proposals.find((p) => p.id === id)?.status;

  it('re-checks a proposal on approval: the date has passed', () => {
    const id = pendingId();
    setClock(() => new Date(2026, 11, 1, 9, 0));
    expect(rest().decideProposal(id, 'approved', owner)).toEqual({ ok: false, error: 'pastDate' });
    expect(statusOf(id)).toBe('pending');
    expect(alerts()).toHaveLength(0);
  });

  it('re-checks a proposal on approval: approved leave now covers the target day', () => {
    const id = pendingId();
    expect(rest().addLeave({ type: 'annual', from: '2026-12-02', to: '2026-12-02' }, owner).ok).toBe(true);
    expect(rest().decideProposal(id, 'approved', owner)).toEqual({ ok: false, error: 'onLeave' });
    expect(statusOf(id)).toBe('pending');
  });

  it('re-checks a proposal on approval: the weekly pattern changed', () => {
    const id = pendingId();
    expect(rest().setPattern({ kind: 'full', dayOfWeek: 3 }, owner)).toBe(true);
    expect(rest().decideProposal(id, 'approved', owner)).toEqual({ ok: false, error: 'notRestDay' });
  });

  it('still lets an employer decline a proposal that no longer fits', () => {
    const id = pendingId();
    setClock(() => new Date(2026, 11, 1, 9, 0));
    expect(rest().decideProposal(id, 'declined', owner).ok).toBe(true);
  });

  it('rejects a second swap onto the same day and never approves two swaps onto one day', () => {
    expect(rest().propose({ date: '2026-12-06', swapTo: '2026-12-02' }, helper)).toEqual({ ok: false, error: 'duplicate' });
    const seeded = pendingId();
    const twin = { id: 'rp_twin', date: '2026-12-06', swapTo: '2026-12-02', status: 'pending' as const, proposedBy: helper.id, createdAt: NOW.toISOString() };
    useRest.setState({ proposals: [twin, ...rest().proposals] });
    expect(rest().decideProposal(seeded, 'approved', owner).ok).toBe(true);
    expect(rest().decideProposal(twin.id, 'approved', owner)).toEqual({ ok: false, error: 'alreadyRestDay' });
    expect(statusOf(twin.id)).toBe('pending');
  });

  it('records a decline', () => {
    const id = rest().proposals.find((p) => p.status === 'pending')!.id;
    expect(rest().decideProposal(id, 'declined', owner)).toEqual({ ok: true, value: id });
    expect(alerts()[0].title).toBe('Rest-day change declined');
  });

  it('lets only the proposer cancel a pending proposal', () => {
    const id = rest().proposals.find((p) => p.status === 'pending')!.id;
    expect(rest().cancelProposal(id, owner)).toBe(false);
    expect(rest().cancelProposal(id, helper)).toBe(true);
    expect(rest().proposals.find((p) => p.id === id)?.status).toBe('cancelled');
    expect(rest().cancelProposal(id, helper)).toBe(false);
  });
});

describe('leave (F5)', () => {
  it('records helper leave as pending and notifies the family', () => {
    const r = rest().addLeave({ type: 'medical', from: '2026-11-20', to: '2026-11-20', photoUri: 'file:///mc.jpg' }, helper);
    expect(r.ok).toBe(true);
    expect(rest().leave[0]).toMatchObject({ type: 'medical', status: 'pending', photoUri: 'file:///mc.jpg' });
    expect(alerts()[0]).toMatchObject({ title: 'Siti added medical leave', href: '/rest/leave' });
  });

  it('auto-approves leave recorded by an employer and tells the helper', () => {
    register();
    expect(rest().addLeave({ type: 'annual', from: '2026-11-25', to: '2026-11-26' }, owner).ok).toBe(true);
    expect(rest().leave[0].status).toBe('approved');
    expect(helperRestStatus('2026-11-25')).toBe('leave');
    expect(alerts()).toHaveLength(1);
    expect(alerts()[0]).toMatchObject({ audience: 'helper', fromMemberId: owner.id, href: '/rest/leave', title: 'Mei Ling (Mum) recorded annual leave for you' });
  });

  it('tells the helper when an employer cancels leave, but not when she withdraws her own', () => {
    expect(rest().cancelLeave('lv_demo_home', co)).toBe(true);
    expect(alerts()).toHaveLength(1);
    expect(alerts()[0]).toMatchObject({ audience: 'helper', fromMemberId: co.id, title: 'Wei Jie (Dad) cancelled home leave' });
    const r = rest().addLeave({ type: 'annual', from: '2026-11-30', to: '2026-11-30' }, helper);
    if (!r.ok) throw new Error('expected ok');
    expect(rest().cancelLeave(r.value, owner)).toBe(true);
    expect(alerts().filter((a) => a.audience === 'helper')).toHaveLength(2);
    const r2 = rest().addLeave({ type: 'annual', from: '2026-12-01', to: '2026-12-01' }, helper);
    if (!r2.ok) throw new Error('expected ok');
    expect(rest().cancelLeave(r2.value, helper)).toBe(true);
    expect(alerts().filter((a) => a.audience === 'helper')).toHaveLength(2);
  });

  it('forbids family and viewer, and rejects overlaps', () => {
    expect(rest().addLeave({ type: 'annual', from: '2026-11-25', to: '2026-11-26' }, viewer)).toEqual({ ok: false, error: 'forbidden' });
    expect(rest().addLeave({ type: 'annual', from: '2026-11-25', to: '2026-11-26' }, family)).toEqual({ ok: false, error: 'forbidden' });
    expect(rest().addLeave({ type: 'annual', from: '2026-12-20', to: '2026-12-21' }, helper)).toEqual({ ok: false, error: 'overlap' });
  });

  it('lets employers approve or decline pending leave only', () => {
    const r = rest().addLeave({ type: 'unpaid', from: '2026-11-30', to: '2026-11-30' }, helper);
    if (!r.ok) throw new Error('expected ok');
    expect(rest().decideLeave(r.value, 'approved', helper)).toBe(false);
    expect(rest().decideLeave(r.value, 'declined', owner)).toBe(true);
    expect(rest().leave.find((l) => l.id === r.value)?.status).toBe('declined');
    expect(alerts()[0].title).toBe('Leave declined');
    expect(rest().decideLeave(r.value, 'approved', owner)).toBe(false);
  });

  it('approves pending leave', () => {
    const r = rest().addLeave({ type: 'annual', from: '2026-11-30', to: '2026-11-30' }, helper);
    if (!r.ok) throw new Error('expected ok');
    expect(rest().decideLeave(r.value, 'approved', co)).toBe(true);
    expect(alerts()[0].title).toBe('Leave approved');
  });

  it('lets the creator cancel pending leave and employers cancel approved leave', () => {
    const r = rest().addLeave({ type: 'annual', from: '2026-11-30', to: '2026-11-30' }, helper);
    if (!r.ok) throw new Error('expected ok');
    expect(rest().cancelLeave(r.value, viewer)).toBe(false);
    expect(rest().cancelLeave(r.value, helper)).toBe(true);
    expect(rest().cancelLeave(r.value, helper)).toBe(false);
    expect(rest().cancelLeave('lv_demo_home', helper)).toBe(false);
    expect(rest().cancelLeave('lv_demo_home', owner)).toBe(true);
    expect(rest().cancelLeave('missing', owner)).toBe(false);
  });
});
