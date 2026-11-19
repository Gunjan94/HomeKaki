import { render, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';

import { notifyFamily } from '@/core/alerts/store';
import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { startAlertNotifications } from '../notifications/alert-notifier';
import { NotificationScheduler } from '../notifications/NotificationScheduler';
import { register } from '../register';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date' },
  getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  setNotificationHandler: jest.fn(),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  getAllScheduledNotificationsAsync: jest.fn(async () => []),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
}));

const mockItems = [{ id: 'sweep', source: 'tasks', icon: '🧹', title: 'Sweep floor', time: '09:00', status: 'todo', href: '/tasks/sweep' }];
jest.mock('@/core/today/registry', () => ({ useAllTodayItems: () => mockItems }));

const N = jest.mocked(Notifications);

beforeAll(() => initI18n('en'));
beforeEach(() => {
  jest.clearAllMocks();
  setClock(() => new Date(2026, 10, 19, 6, 45));
  resetAllStores();
});
afterAll(resetClock);

describe('NotificationScheduler', () => {
  it('schedules the helper’s digest and reminders and opens tapped items', async () => {
    useSession.getState().switchMember(DEMO_IDS.helper);
    await render(<NotificationScheduler />);
    await waitFor(() => expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(2));
    expect(N.scheduleNotificationAsync.mock.calls.map(([r]) => r.identifier)).toEqual(['hk-plan-digest-2026-11-19', 'hk-plan-rem-sweep']);
    const onTap = N.addNotificationResponseReceivedListener.mock.calls[0][0];
    onTap({ notification: { request: { content: { data: { href: '/tasks/sweep' } } } } } as never);
    expect(router.push).toHaveBeenCalledWith('/tasks/sweep');
  });

  it('schedules nothing for family members', async () => {
    await render(<NotificationScheduler />);
    await waitFor(() => expect(N.getAllScheduledNotificationsAsync).toHaveBeenCalled());
    expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});

describe('register', () => {
  it('installs the handler and turns family alerts into local notifications', async () => {
    register();
    expect(N.setNotificationHandler).toHaveBeenCalled();
    notifyFamily({ source: 'careElderly', severity: 'urgent', icon: '🚨', title: 'Ah Ma needs help', href: '/care' });
    await waitFor(() => expect(N.scheduleNotificationAsync).toHaveBeenCalled());
    expect(N.scheduleNotificationAsync).toHaveBeenCalledWith(expect.objectContaining({
      content: expect.objectContaining({ title: '🚨 Ah Ma needs help', sound: true, data: { href: '/care' } }),
      trigger: null,
    }));
    startAlertNotifications()();
  });
});
