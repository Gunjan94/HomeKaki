/** The real (tabs) layout under expo-router: role-based tab sets, landing redirects, and no tab bar for the viewer. */
import { act } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';

import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import TabsLayout from '@/app/(tabs)/_layout';

jest.mock('@/features/content/notifications/NotificationScheduler', () => ({ NotificationScheduler: () => null }));
jest.mock('@/features/tasks/screens/TodayScreen', () => {
  const { Text: T } = jest.requireActual('react-native');
  return { TodayScreen: () => <T>today</T> };
});

function stub(label: string) {
  return function StubTab() {
    return <Text>{label}</Text>;
  };
}

function renderTabs() {
  const IndexTab = jest.requireActual('@/app/(tabs)/index').default;
  return renderRouter(
    {
      '(tabs)/_layout': TabsLayout,
      '(tabs)/index': IndexTab,
      '(tabs)/shopping': stub('shopping'),
      '(tabs)/ask': stub('ask'),
      '(tabs)/me': stub('me'),
      '(tabs)/home': stub('home'),
      '(tabs)/plan': stub('plan'),
      '(tabs)/care': stub('care'),
      '(tabs)/household': stub('household'),
      '(tabs)/viewer': stub('viewer'),
    },
    { initialUrl: '/' },
  );
}

const tabIds = () => screen.queryAllByTestId(/^tab-(?!bar)/).map((n) => String(n.props.testID).replace('tab-', ''));

beforeAll(() => initI18n('en'));
beforeEach(() => resetAllStores());

it('helper lands on Today with Today · Shopping · Ask · Me', async () => {
  useSession.getState().switchMember(DEMO_IDS.helper);
  await act(async () => {
    renderTabs();
  });
  expect(screen.getByText('today')).toBeTruthy();
  expect(tabIds()).toEqual(['index', 'shopping', 'ask', 'me']);
});

it.each([DEMO_IDS.owner, DEMO_IDS.coEmployer, DEMO_IDS.family])('%s lands on Home with Home · Plan · Care · Household', async (id) => {
  useSession.getState().switchMember(id);
  await act(async () => {
    renderTabs();
  });
  expect(screen.getByText('home')).toBeTruthy();
  expect(screen).toHavePathname('/home');
  expect(tabIds()).toEqual(['home', 'plan', 'care', 'household']);
});

it('viewer lands on the simple screen with no tab bar', async () => {
  useSession.getState().switchMember(DEMO_IDS.viewer);
  await act(async () => {
    renderTabs();
  });
  expect(screen.getByText('viewer')).toBeTruthy();
  expect(screen.queryByTestId('tab-bar')).toBeNull();
});
