import * as Notifications from 'expo-notifications';

import { deliver, hasPermission, installForegroundHandler, onNotificationOpened, replacePlanned, requestPermission } from '../notifications/adapter';

jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date' },
  getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  setNotificationHandler: jest.fn(),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  getAllScheduledNotificationsAsync: jest.fn(async () => [{ identifier: 'hk-plan-old' }, { identifier: 'hk-alert-quiet' }]),
  addNotificationResponseReceivedListener: jest.fn(),
}));

const N = jest.mocked(Notifications);
const now = new Date(2026, 10, 19, 9, 0);
const later = new Date(2026, 10, 19, 10, 0);
const n = (id: string, at: Date, extra = {}) => ({ id, at, title: 'T', body: 'B', ...extra });

describe('notifications adapter', () => {
  beforeEach(() => jest.clearAllMocks());

  it('reads and requests permission', async () => {
    expect(await hasPermission()).toBe(true);
    N.requestPermissionsAsync.mockResolvedValueOnce({ granted: false } as never);
    expect(await requestPermission()).toBe(false);
  });

  it('presents due notifications now and schedules future ones by date', async () => {
    await deliver(n('hk-alert-a', now, { silent: true, data: { href: '/care' } }), now);
    expect(N.scheduleNotificationAsync).toHaveBeenLastCalledWith({
      identifier: 'hk-alert-a', content: { title: 'T', body: 'B', sound: false, data: { href: '/care' } }, trigger: null,
    });
    await deliver(n('hk-alert-quiet', later), now);
    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith('hk-alert-quiet');
    expect(N.scheduleNotificationAsync).toHaveBeenLastCalledWith(expect.objectContaining({ trigger: { type: 'date', date: later } }));
  });

  it('does nothing without permission', async () => {
    N.getPermissionsAsync.mockResolvedValue({ granted: false } as never);
    await deliver(n('x', now), now);
    await replacePlanned([n('hk-plan-a', later)], now);
    expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
    N.getPermissionsAsync.mockResolvedValue({ granted: true } as never);
  });

  it('replaces only planned notifications and skips ones already past', async () => {
    await replacePlanned([n('hk-plan-past', now), n('hk-plan-next', later)], now);
    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
    expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith('hk-plan-old');
    expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    expect(N.scheduleNotificationAsync).toHaveBeenCalledWith(expect.objectContaining({ identifier: 'hk-plan-next' }));
  });

  it('installs a foreground handler that shows banners', async () => {
    installForegroundHandler();
    const handler = N.setNotificationHandler.mock.calls[0][0];
    await expect(handler?.handleNotification({} as never)).resolves.toMatchObject({ shouldShowBanner: true });
  });

  it('reports the route of a tapped notification', () => {
    const remove = jest.fn();
    N.addNotificationResponseReceivedListener.mockReturnValue({ remove } as never);
    const opened = jest.fn();
    const off = onNotificationOpened(opened);
    const listener = N.addNotificationResponseReceivedListener.mock.calls[0][0];
    listener({ notification: { request: { content: { data: { href: '/tasks/1' } } } } } as never);
    listener({ notification: { request: { content: { data: {} } } } } as never);
    expect(opened).toHaveBeenCalledTimes(1);
    expect(opened).toHaveBeenCalledWith('/tasks/1');
    off();
    expect(remove).toHaveBeenCalled();
  });
});
