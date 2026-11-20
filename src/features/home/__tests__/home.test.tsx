import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { bootstrapApp } from '@/core/bootstrap';
import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import type { InboxItem } from '@/core/inbox/types';
import { useSession } from '@/core/session/session-store';
import { HomeScreen } from '@/features/home/HomeScreen';
import { InboxScreen } from '@/features/home/InboxScreen';
import { dayPart, longDate, shortName } from '@/features/home/greeting';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn(), replace: jest.fn() }, Stack: { Screen: () => null } }));

jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  scheduleNotificationAsync: jest.fn(async () => 'n1'),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  setNotificationHandler: jest.fn(),
  SchedulableTriggerInputTypes: { DATE: 'date', TIME_INTERVAL: 'timeInterval', DAILY: 'daily' },
}));

const mockInbox: { items: InboxItem[] } = { items: [] };
jest.mock('@/features/tasks/inbox', () => ({ useInboxItems: () => mockInbox.items }));
jest.mock('@/features/shopping/inbox', () => ({ useInboxItems: () => [] }));
jest.mock('@/features/rest/inbox', () => ({ useInboxItems: () => [] }));
jest.mock('@/features/care-elderly/inbox', () => ({ useInboxItems: () => [] }));

beforeAll(() => {
  initI18n('en');
  bootstrapApp();
});
beforeEach(() => {
  resetAllStores();
  mockInbox.items = [];
  jest.clearAllMocks();
  setClock(() => new Date(2026, 10, 20, 9, 0));
});
afterAll(() => resetClock());

describe('greeting helpers', () => {
  it('picks the part of day', () => {
    expect(dayPart(new Date(2026, 0, 1, 7))).toBe('goodMorning');
    expect(dayPart(new Date(2026, 0, 1, 13))).toBe('goodAfternoon');
    expect(dayPart(new Date(2026, 0, 1, 20))).toBe('goodEvening');
  });

  it('shortens names and formats dates', () => {
    expect(shortName('Mei Ling (Mum)')).toBe('Mei Ling');
    expect(shortName(undefined)).toBe('');
    expect(longDate(new Date(2026, 10, 20), 'en')).toMatch(/Friday.*20.*November/);
  });
});

describe('HomeScreen', () => {
  it('greets the owner, shows the helper progress and an all-clear inbox', async () => {
    useSession.getState().switchMember(DEMO_IDS.owner);
    await render(<HomeScreen />);
    expect(screen.getByText('Good morning, Mei Ling')).toBeTruthy();
    expect(screen.getByText("Siti's day")).toBeTruthy();
    expect(screen.getByTestId('home-all-clear')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('home-progress'));
    expect(router.push).toHaveBeenCalledWith('/plan');
    await fireEvent.press(screen.getByText('Open'));
    expect(router.push).toHaveBeenCalledWith('/care');
  });

  it('lists up to three Needs-you items', async () => {
    mockInbox.items = ['a', 'b', 'c', 'd'].map((id) => ({
      id, source: 'tasks', kind: 'request', urgency: 'normal', title: `Item ${id}`, createdAt: '2026-11-20T08:00:00Z', actions: [],
    }));
    await render(<HomeScreen />);
    expect(screen.getByText('Item a')).toBeTruthy();
    expect(screen.getByText('Item c')).toBeTruthy();
    expect(screen.queryByText('Item d')).toBeNull();
    expect(screen.getByText('4')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('home-needs-more'));
    expect(router.push).toHaveBeenCalledWith('/household/inbox');
  });

  it('opens notifications and shows a status card per person in care', async () => {
    useSession.getState().switchMember(DEMO_IDS.owner);
    await render(<HomeScreen />);
    await fireEvent.press(screen.getByTestId('home-notifications'));
    expect(router.push).toHaveBeenCalledWith('/content/notifications');
    expect(screen.queryAllByTestId(/^home-care-/).length).toBeGreaterThan(0);
  });
});

describe('InboxScreen', () => {
  it('lists every item, or says all caught up', async () => {
    const r = await render(<InboxScreen />);
    expect(screen.getByTestId('inbox-empty')).toBeTruthy();
    await r.unmount();
    mockInbox.items = ['a', 'b', 'c', 'd'].map((id) => ({
      id, source: 'tasks', kind: 'request', urgency: 'normal', title: `Item ${id}`, createdAt: '2026-11-20T08:00:00Z', actions: [],
    }));
    await render(<InboxScreen />);
    expect(screen.getByText('Item d')).toBeTruthy();
  });
});
