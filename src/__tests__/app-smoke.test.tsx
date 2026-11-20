/**
 * Integration smoke test: every role's tabs render with ALL features registered
 * (catches cross-feature crashes that per-feature tests cannot see).
 */
import { render, screen } from '@testing-library/react-native';

import { bootstrapApp } from '@/core/bootstrap';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { showsTabBar, tabsFor, type TabName } from '@/core/navigation/role-tabs';
import type { Role } from '@/core/session/types';
import { CareScreen } from '@/features/care-hub/CareScreen';
import { HomeScreen } from '@/features/home/HomeScreen';
import { ViewerScreen } from '@/features/care-elderly/screens/ViewerScreen';
import { HouseholdScreen } from '@/features/household/screens/HouseholdScreen';
import { MeScreen } from '@/features/household/screens/MeScreen';
import { ShoppingScreen } from '@/features/shopping/screens/ShoppingScreen';
import { RequestsScreen } from '@/features/tasks/screens/RequestsScreen';
import { TasksScreen } from '@/features/tasks/screens/TasksScreen';
import { TodayScreen } from '@/features/tasks/screens/TodayScreen';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => ({}),
  useFocusEffect: () => undefined,
  Stack: { Screen: () => null },
  Link: ({ children }: { children: unknown }) => children,
}));
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  scheduleNotificationAsync: jest.fn(async () => 'n1'),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  setNotificationHandler: jest.fn(),
  SchedulableTriggerInputTypes: { DATE: 'date', TIME_INTERVAL: 'timeInterval', DAILY: 'daily' },
}));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));
jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true })),
  launchCameraAsync: jest.fn(async () => ({ canceled: true })),
  MediaTypeOptions: { Images: 'Images' },
}));

const ROLES = [
  [DEMO_IDS.owner, 'owner'],
  [DEMO_IDS.coEmployer, 'coEmployer'],
  [DEMO_IDS.family, 'family'],
  [DEMO_IDS.viewer, 'viewer'],
  [DEMO_IDS.helper, 'helper'],
] as const satisfies readonly (readonly [string, Role])[];

/** The screen each tab file in src/app/(tabs) shows, and a testID it must render. */
const TAB_SCREENS: Record<TabName, readonly [() => React.JSX.Element | null, string | null]> = {
  index: [TodayScreen, 'today-screen'],
  shopping: [ShoppingScreen, null],
  ask: [RequestsScreen, null],
  me: [MeScreen, 'me-screen'],
  home: [HomeScreen, 'home-screen'],
  plan: [TasksScreen, null],
  care: [CareScreen, 'care-screen'],
  household: [HouseholdScreen, 'household-screen'],
  viewer: [ViewerScreen, 'viewer-screen'],
};

beforeAll(() => {
  initI18n('en');
  bootstrapApp();
});
beforeEach(() => resetAllStores());

describe.each(ROLES)('as %s (%s)', (memberId, role) => {
  beforeEach(() => useSession.getState().switchMember(memberId));

  it('has no More tab', () => {
    expect(tabsFor(role) as readonly string[]).not.toContain('more');
    expect(showsTabBar(role)).toBe(role !== 'viewer');
  });

  it.each(tabsFor(role).map((name) => [name] as const))('renders the %s tab', async (name) => {
    const [Tab, testID] = TAB_SCREENS[name];
    await render(<Tab />);
    if (testID) expect(screen.getByTestId(testID)).toBeTruthy();
    const help = role === 'viewer' ? 'viewer-help' : 'help-button';
    expect(screen.getAllByTestId(help).length).toBeGreaterThan(0);
  });
});

describe('demo Today content', () => {
  it.each([DEMO_IDS.helper, DEMO_IDS.owner])('shows a non-empty, multi-feature Today list for %s', async (memberId) => {
    useSession.getState().switchMember(memberId);
    await render(<TodayScreen />);
    expect(screen.getByTestId('today-screen')).toBeTruthy();
    const rows = screen.queryAllByTestId(/^today-(?!screen)/);
    const sources = new Set(rows.map((r) => String(r.props.testID).replace(/^today-/, '').split(/[:_-]/)[0]));
    expect(rows.length).toBeGreaterThan(5);
    expect(sources.size).toBeGreaterThanOrEqual(3);
  });
});
