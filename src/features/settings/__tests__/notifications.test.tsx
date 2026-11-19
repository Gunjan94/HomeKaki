import { fireEvent, render, screen } from '@testing-library/react-native';

import SettingsNotificationsRoute from '@/app/settings/notifications';
import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import type { TodayItem } from '@/core/today/types';
import { planHelperNotifications, prefsFor } from '@/features/content/domain/notification-plan';
import { useNotificationPrefs } from '@/features/content/notifications/prefs-store';

jest.mock('expo-router', () => ({ Stack: { Screen: () => null }, router: { push: jest.fn() } }));
jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date' },
  getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
}));
jest.mock('@/core/today/registry', () => ({ useAllTodayItems: () => [] }));

const THURSDAY = new Date(2026, 10, 19, 6, 45);
const items: TodayItem[] = [{ id: 'sweep', source: 'tasks', icon: '🧹', title: 'Sweep floor', time: '09:00', status: 'todo' }];
const copy = { digestTitle: () => 'd', digestBody: () => 'b', reminderTitle: () => 'r', reminderBody: () => 'rb' };

beforeAll(() => initI18n('en'));
beforeEach(() => {
  setClock(() => THURSDAY);
  resetAllStores();
});
afterAll(resetClock);

describe('Settings → Notifications (single source of prefs)', () => {
  it('turning task reminders off is honoured by the reminder planner', async () => {
    useSession.getState().switchMember(DEMO_IDS.helper);
    await render(<SettingsNotificationsRoute />);
    await fireEvent(screen.getByTestId('toggle-taskReminders'), 'valueChange', false);
    const prefs = prefsFor(useNotificationPrefs.getState().byMember, DEMO_IDS.helper);
    expect(prefs.taskReminders).toBe(false);
    const plan = planHelperNotifications({ items, now: THURSDAY, quietHours: undefined, prefs, role: 'helper', isOff: () => false, copy });
    expect(plan.some((n) => n.id.startsWith('hk-plan-rem-'))).toBe(false);
  });
});
