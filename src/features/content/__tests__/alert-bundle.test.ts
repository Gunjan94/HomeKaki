import type { FamilyAlert } from '@/core/alerts/store';
import type { Member } from '@/core/session/types';
import {
  addToBundle, alertRecipient, composeBundle, EMPTY_BUNDLE, isBundleDue, liveDeferred, planAlertDelivery, type AlertCopy,
} from '../domain/alert-bundle';
import { DEFAULT_PREFS } from '../domain/notification-plan';

const at = (h: number, m = 0, day = 19) => new Date(2026, 10, day, h, m);
const alert = (id: string, over: Partial<FamilyAlert> = {}): FamilyAlert => ({
  id, source: 'careElderly', severity: 'info', icon: '💊', title: `t-${id}`, createdAt: at(9).toISOString(), acknowledgedBy: [], ...over,
});
const copy: AlertCopy = { bundleTitle: (n) => `${n} alerts` };
const quiet = { start: '22:00', end: '06:30' };
const member = (role: Member['role'], id = 'm1'): Member => ({
  id, householdId: 'hh', displayName: id, role, language: 'en', largeText: false, avatarEmoji: '🙂',
});

describe('bundle state', () => {
  it('collects alerts and becomes due after the window', () => {
    const s1 = addToBundle(EMPTY_BUNDLE, alert('a'), 1000);
    const s2 = addToBundle(s1, alert('b'), 20_000);
    expect(s1).not.toBe(EMPTY_BUNDLE);
    expect(EMPTY_BUNDLE.pending).toEqual([]);
    expect(s2).toEqual({ pending: [alert('a'), alert('b')], openedAt: 1000 });
    expect(isBundleDue(s2, 30_000, 60_000)).toBe(false);
    expect(isBundleDue(s2, 61_000, 60_000)).toBe(true);
    expect(isBundleDue(EMPTY_BUNDLE, 1e9, 60_000)).toBe(false);
  });

  it('is due immediately when an urgent alert arrives', () => {
    const s = addToBundle(addToBundle(EMPTY_BUNDLE, alert('a'), 0), alert('b', { severity: 'urgent' }), 10);
    expect(isBundleDue(s, 10)).toBe(true);
  });
});

describe('composeBundle', () => {
  it('shows a single alert as-is', () => {
    expect(composeBundle([alert('a', { body: 'details', href: '/care' })], copy)).toEqual({
      title: '💊 t-a', body: 'details', severity: 'info', href: '/care',
    });
  });

  it('collapses several alerts into one notification with the highest severity', () => {
    const out = composeBundle([alert('a'), alert('b', { severity: 'warning', icon: '🐶' })], copy);
    expect(out).toEqual({ title: '2 alerts', body: '💊 t-a\n🐶 t-b', severity: 'warning', href: undefined });
  });
});

describe('planAlertDelivery', () => {
  it('delivers immediately with sound outside quiet hours and clears deferred alerts', () => {
    const r = planAlertDelivery([alert('a'), alert('b')], [alert('old')], at(9), quiet, copy);
    expect(r.notification).toMatchObject({ id: 'hk-alert-a', at: at(9), title: '2 alerts', silent: false });
    expect(r.deferred).toEqual([]);
  });

  it('defers non-urgent alerts to the end of quiet hours, merging earlier deferred ones', () => {
    const first = planAlertDelivery([alert('a')], [], at(23), quiet, copy);
    expect(first.notification).toMatchObject({ id: 'hk-alert-quiet', at: at(6, 30, 20), title: '💊 t-a' });
    const second = planAlertDelivery([alert('b')], first.deferred, at(23, 30), quiet, copy);
    expect(second.notification).toMatchObject({ id: 'hk-alert-quiet', title: '2 alerts', body: '💊 t-a\n💊 t-b' });
    expect(second.deferred.map((a) => a.id)).toEqual(['a', 'b']);
  });

  it('delivers urgent alerts during quiet hours silently (no ping)', () => {
    const r = planAlertDelivery([alert('u', { severity: 'urgent' })], [alert('d')], at(2), quiet, copy);
    expect(r.notification).toMatchObject({ id: 'hk-alert-u', at: at(2), silent: true });
    expect(r.deferred.map((a) => a.id)).toEqual(['d']);
  });

  it('records when deferred alerts are due, and none outside quiet hours', () => {
    expect(planAlertDelivery([alert('a')], [], at(23), quiet, copy).deferredUntil).toEqual(at(6, 30, 20));
    expect(planAlertDelivery([alert('a')], [], at(9), quiet, copy).deferredUntil).toBeNull();
  });

  it('does not repeat last night’s alerts on the next night', () => {
    const night1 = planAlertDelivery([alert('a')], [], at(23), quiet, copy);
    expect(liveDeferred(night1.deferred, night1.deferredUntil, at(2, 0, 20))).toEqual([alert('a')]);
    const carried = liveDeferred(night1.deferred, night1.deferredUntil, at(23, 0, 20));
    expect(carried).toEqual([]);
    const night2 = planAlertDelivery([alert('b')], carried, at(23, 0, 20), quiet, copy);
    expect(night2.notification).toMatchObject({ id: 'hk-alert-quiet', title: '💊 t-b', at: at(6, 30, 21) });
    expect(night2.deferred.map((a) => a.id)).toEqual(['b']);
    expect(liveDeferred([alert('x')], null, at(9))).toEqual([alert('x')]);
  });

  it('includes the route for single alerts', () => {
    expect(planAlertDelivery([alert('a', { href: '/care' })], [], at(9), quiet, copy).notification.data).toEqual({ href: '/care' });
  });
});

describe('alertRecipient', () => {
  it('notifies family roles and viewers with alerts enabled, never the sender or the helper', () => {
    expect(alertRecipient(alert('a'), member('owner'), DEFAULT_PREFS)).toBe(true);
    expect(alertRecipient(alert('a'), member('viewer'), DEFAULT_PREFS)).toBe(true);
    expect(alertRecipient(alert('a'), member('helper'), DEFAULT_PREFS)).toBe(false);
    expect(alertRecipient(alert('a', { fromMemberId: 'm1' }), member('family'), DEFAULT_PREFS)).toBe(false);
    expect(alertRecipient(alert('a'), member('owner'), { ...DEFAULT_PREFS, familyAlerts: false })).toBe(false);
    expect(alertRecipient(alert('a'), member('owner'), { ...DEFAULT_PREFS, enabled: false })).toBe(false);
    expect(alertRecipient(alert('a'), undefined, DEFAULT_PREFS)).toBe(false);
  });
});
