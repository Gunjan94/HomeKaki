import { notifyFamily, type FamilyAlert } from '@/core/alerts/store';
import { resetAllStores } from '@/core/data/persisted-store';
import type { Member } from '@/core/session/types';
import { DEFAULT_PREFS } from '../domain/notification-plan';
import { createAlertNotifier, startAlertNotifications, type AlertNotifierDeps } from '../notifications/alert-notifier';

jest.mock('expo-notifications', () => ({}));

const at = (h: number, m = 0) => new Date(2026, 10, 19, h, m);
const owner: Member = { id: 'o', householdId: 'hh', displayName: 'O', role: 'owner', language: 'en', largeText: false, avatarEmoji: '👩' };
const alert = (id: string, over: Partial<FamilyAlert> = {}): FamilyAlert => ({
  id, source: 'carePet', severity: 'info', icon: '🐶', title: id, createdAt: at(9).toISOString(), acknowledgedBy: [], ...over,
});

function setup(time: Date, member: Member = owner) {
  const deliver = jest.fn(async () => undefined);
  const deps: AlertNotifierDeps = {
    context: () => ({ member, prefs: DEFAULT_PREFS, quietHours: { start: '22:00', end: '06:30' } }),
    deliver,
    copy: () => ({ bundleTitle: (n) => `${n} alerts` }),
    now: () => time,
    windowMs: 1000,
  };
  return { deliver, deps, notifier: createAlertNotifier(deps) };
}

describe('alert notifier', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('bundles alerts that arrive within the window into one notification', () => {
    const { deliver, notifier } = setup(at(9));
    notifier.onAlert(alert('a'));
    notifier.onAlert(alert('b'));
    expect(deliver).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1000);
    expect(deliver).toHaveBeenCalledTimes(1);
    expect(deliver).toHaveBeenCalledWith(expect.objectContaining({ title: '2 alerts', silent: false }), at(9));
    notifier.flush();
    expect(deliver).toHaveBeenCalledTimes(1);
  });

  it('sends urgent alerts straight away together with anything pending', () => {
    const { deliver, notifier } = setup(at(9));
    notifier.onAlert(alert('a'));
    notifier.onAlert(alert('help', { severity: 'urgent' }));
    expect(deliver).toHaveBeenCalledWith(expect.objectContaining({ title: '2 alerts' }), at(9));
    jest.advanceTimersByTime(5000);
    expect(deliver).toHaveBeenCalledTimes(1);
  });

  it('holds alerts during quiet hours until they end', () => {
    const { deliver, notifier } = setup(at(23));
    notifier.onAlert(alert('a'));
    jest.advanceTimersByTime(1000);
    notifier.onAlert(alert('b'));
    jest.advanceTimersByTime(1000);
    expect(deliver).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: 'hk-alert-quiet', title: '2 alerts', at: new Date(2026, 10, 20, 6, 30) }),
      at(23),
    );
  });

  it('does not bring last night’s deferred alerts back the next night', () => {
    let time = at(23);
    const deliver = jest.fn(async () => undefined);
    const notifier = createAlertNotifier({
      context: () => ({ member: owner, prefs: DEFAULT_PREFS, quietHours: { start: '22:00', end: '06:30' } }),
      deliver,
      copy: () => ({ bundleTitle: (n) => `${n} alerts` }),
      now: () => time,
      windowMs: 1000,
    });
    notifier.onAlert(alert('a'));
    jest.advanceTimersByTime(1000);
    time = new Date(2026, 10, 20, 23, 0);
    notifier.onAlert(alert('b'));
    jest.advanceTimersByTime(1000);
    expect(deliver).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: 'hk-alert-quiet', title: '🐶 b', at: new Date(2026, 10, 21, 6, 30) }),
      time,
    );
  });

  it('ignores alerts for helpers and alerts the member sent', () => {
    const helper = setup(at(9), { ...owner, role: 'helper' });
    helper.notifier.onAlert(alert('a'));
    const self = setup(at(9));
    self.notifier.onAlert(alert('b', { fromMemberId: 'o' }));
    jest.advanceTimersByTime(5000);
    expect(helper.deliver).not.toHaveBeenCalled();
    expect(self.deliver).not.toHaveBeenCalled();
  });

  it('subscribes to the family alerts channel once and can stop', () => {
    resetAllStores();
    const { deliver, deps } = setup(at(9));
    const stop = startAlertNotifications(deps);
    expect(startAlertNotifications(deps)).toBe(stop);
    notifyFamily({ source: 'careElderly', severity: 'urgent', icon: '🚨', title: 'Ah Ma needs help' });
    expect(deliver).toHaveBeenCalledWith(expect.objectContaining({ title: '🚨 Ah Ma needs help' }), at(9));
    stop();
    notifyFamily({ source: 'careElderly', severity: 'urgent', icon: '🚨', title: 'again' });
    expect(deliver).toHaveBeenCalledTimes(1);
  });
});
