/**
 * Integration smoke test: every tab renders for every demo role with ALL features registered
 * (catches cross-feature crashes that per-feature tests cannot see).
 */
import { render, screen } from '@testing-library/react-native';

import { bootstrapApp } from '@/core/bootstrap';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { CareScreen } from '@/features/care-hub/CareScreen';
import { MoreScreen } from '@/features/household/screens/MoreScreen';
import { ShoppingScreen } from '@/features/shopping/screens/ShoppingScreen';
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

const ROLES = [DEMO_IDS.owner, DEMO_IDS.coEmployer, DEMO_IDS.family, DEMO_IDS.viewer, DEMO_IDS.helper] as const;
const TABS = [
  ['today', TodayScreen, 'today-screen'],
  ['shopping', ShoppingScreen, null],
  ['care', CareScreen, 'care-screen'],
  ['more', MoreScreen, 'more-screen'],
] as const;

beforeAll(() => {
  initI18n('en');
  bootstrapApp();
});
beforeEach(() => resetAllStores());

describe.each(ROLES)('as %s', (memberId) => {
  beforeEach(() => useSession.getState().switchMember(memberId));
  it.each(TABS)('renders the %s tab', async (_name, Tab, testID) => {
    await render(<Tab />);
    if (testID) expect(screen.getByTestId(testID)).toBeTruthy();
    expect(screen.getAllByTestId('help-button').length).toBeGreaterThan(0);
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
