import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { useAlerts } from '@/core/alerts/store';
import { registerShoppingAdder } from '@/core/contracts/shopping';
import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { ToastProvider } from '@/core/ui';
import { CareScreen } from '@/features/care-hub/CareScreen';
import { alertIcon, useInboxItems } from '../inbox';
import { ElderlyDetailRoute, ElderlyDetailScreen } from '../screens/ElderlyDetailScreen';
import { ElderlyListScreen } from '../screens/ElderlyListScreen';
import { ReadingsScreen } from '../screens/ReadingsScreen';
import { ViewerScreen } from '../screens/ViewerScreen';
import { CareSection } from '../section';
import { DEMO_ELDERLY_ID } from '../seed';
import { useCareElderly } from '../store';

const mockPush = jest.fn();
const mockParams = jest.fn(() => ({ id: 'el_ahma' }) as Record<string, string>);
jest.mock('expo-router', () => ({
  router: { push: (...a: unknown[]) => mockPush(...a), replace: jest.fn(), back: jest.fn() },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => mockParams(),
}));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  const { createContext } = jest.requireActual('react');
  return {
    SafeAreaView: View, SafeAreaProvider: View, SafeAreaInsetsContext: createContext(null),
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

const EL = DEMO_ELDERLY_ID;
const as = (who: keyof typeof DEMO_IDS) => act(() => useSession.getState().switchMember(DEMO_IDS[who]));
const alerts = () => useAlerts.getState().alerts;

beforeAll(() => initI18n('en'));
beforeEach(() => {
  setClock(() => new Date(2026, 10, 19, 14, 0));
  resetAllStores();
  mockPush.mockClear();
  mockParams.mockReturnValue({ id: EL });
  registerShoppingAdder(() => 'shop');
});
afterAll(() => resetClock());

describe('CareScreen', () => {
  it('shows a card per person and adds through a sheet', async () => {
    await render(<CareScreen />);
    expect(screen.getByTestId(`ce-section-${EL}`)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('care-add'));
    expect(screen.getByTestId('care-add-sheet')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('care-add-elderly'));
    expect(mockPush).toHaveBeenCalledWith('/care-elderly/new');
  });

  it('hides "add" from the helper and shows an empty state when all care is off', async () => {
    await as('helper');
    const { unmount } = await render(<CareScreen />);
    expect(screen.queryByTestId('care-add')).toBeNull();
    await unmount();
    await as('owner');
    await act(() => useSession.getState().updateHousehold({ care: { elderly: false, children: false, pets: false } }));
    await render(<CareScreen />);
    expect(screen.getByTestId('care-empty')).toBeTruthy();
    expect(screen.queryByTestId('care-add')).toBeNull();
  });

  it('shows the add prompt when no one has been added yet', async () => {
    await act(() => void useCareElderly.getState().removeProfile(EL));
    await render(<CareSection />);
    expect(screen.getByTestId('ce-section-empty')).toBeTruthy();
  });
});

describe('ElderlyDetailScreen segments', () => {
  it('opens the segment from the route and the overview tiles jump to detail', async () => {
    mockParams.mockReturnValue({ id: EL, segment: 'profile' });
    const { unmount } = await render(<ElderlyDetailRoute />);
    expect(screen.getByTestId('ce-profile')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('ce-edit-profile'));
    expect(mockPush).toHaveBeenCalledWith(`/care-elderly/${EL}/edit`);
    await fireEvent.press(screen.getByTestId('ce-go-limits'));
    expect(mockPush).toHaveBeenCalledWith(`/care-elderly/${EL}/readings`);
    await unmount();

    await render(<ElderlyDetailScreen elderlyId={EL} />);
    expect(screen.getByTestId('ce-metric-meds')).toHaveTextContent(/1\/3/);
    expect(screen.getByTestId('ce-coming-up')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('ce-metric-bp'));
    expect(mockPush).toHaveBeenCalledWith(`/care-elderly/${EL}/readings?kind=bp`);
    await fireEvent.press(screen.getByTestId('ce-metric-wellbeing'));
    expect(screen.getByTestId('ce-log')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('ce-seg-overview'));
    await fireEvent.press(screen.getByTestId('ce-metric-meds'));
    expect(screen.getByTestId('ce-schedule')).toBeTruthy();
  });

  it('lets an employer remind the helper about a missed dose', async () => {
    await render(<ElderlyDetailScreen elderlyId={EL} initialSegment="schedule" />);
    expect(screen.getByTestId('ce-missed-notice')).toHaveTextContent(/Amlodipine 5 mg at 08:00 was missed/);
    await fireEvent.press(screen.getByTestId('ce-remind'));
    expect(alerts()[0]).toMatchObject({ audience: 'helper', title: 'Reminder: give Ah Ma Amlodipine 5 mg (08:00)' });
  });

  it('lets the helper give a dose and undo it from the toast', async () => {
    await as('helper');
    await render(<ToastProvider><ElderlyDetailScreen elderlyId={EL} initialSegment="schedule" /></ToastProvider>);
    expect(screen.queryByTestId('ce-remind')).toBeNull();
    await fireEvent.press(screen.getByTestId('ce-give-med_amlodipine-08:00'));
    expect(screen.getByTestId('toast')).toHaveTextContent(/Amlodipine 5 mg marked as given/);
    await fireEvent.press(screen.getByTestId('toast-action'));
    expect(useCareElderly.getState().doses.some((d) => d.medicationId === 'med_amlodipine' && d.dateKey === '2026-11-19')).toBe(false);
  });

  it('opens other areas from the more sheet', async () => {
    await render(<ElderlyDetailScreen elderlyId={EL} />);
    await fireEvent.press(screen.getByTestId('ce-more'));
    await fireEvent.press(screen.getByTestId('ce-menu-edit'));
    expect(mockPush).toHaveBeenCalledWith(`/care-elderly/${EL}/edit`);
    await fireEvent.press(screen.getByTestId('ce-more'));
    await fireEvent.press(screen.getByTestId('ce-go-medicines'));
    expect(mockPush).toHaveBeenCalledWith(`/care-elderly/${EL}/medicines`);
  });

  it('logs readings and meals from the Log segment', async () => {
    await as('helper');
    await render(<ElderlyDetailScreen elderlyId={EL} initialSegment="log" />);
    await fireEvent.press(screen.getByTestId('ce-log-reading-sugar'));
    expect(mockPush).toHaveBeenCalledWith(`/care-elderly/${EL}/readings?kind=sugar`);
    await fireEvent.press(screen.getByTestId('ce-go-meals'));
    expect(mockPush).toHaveBeenCalledWith(`/care-elderly/${EL}/meals`);
  });
});

describe('ReadingsScreen', () => {
  it('starts on the kind passed in', async () => {
    await as('helper');
    await render(<ReadingsScreen elderlyId={EL} initialKind="sugar" />);
    expect(screen.getByText('Blood sugar (mmol/L)')).toBeTruthy();
  });
});

describe('ElderlyListScreen', () => {
  it('offers to add someone when the list is empty', async () => {
    await act(() => void useCareElderly.getState().removeProfile(EL));
    await render(<ElderlyListScreen />);
    expect(screen.getByTestId('ce-list-empty')).toBeTruthy();
  });
});

describe('ViewerScreen', () => {
  it("shows Ah Ma's doses and alerts the family when she needs help", async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await as('viewer');
    await render(<ViewerScreen />);
    expect(screen.getByText('Taken')).toBeTruthy();
    expect(screen.getByText('Not yet taken')).toBeTruthy();
    expect(screen.getByText('Later')).toBeTruthy();
    expect(within(screen.getByTestId('viewer-med-med_amlodipine@2026-11-19T08:00')).getByText('Amlodipine 5 mg')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('viewer-call'));
    expect(open).toHaveBeenCalledWith('tel:+6591234567');
    await fireEvent.press(screen.getByTestId('viewer-help'));
    expect(alerts()[0]).toMatchObject({ severity: 'urgent', title: 'Ah Ma needs help now' });
    expect(screen.getByTestId('viewer-help-sent')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('viewer-call-995'));
    expect(open).toHaveBeenCalledWith('tel:995');
    open.mockRestore();
  });

  it('falls back to the help screen for someone without a care profile', async () => {
    await render(<ViewerScreen />);
    expect(screen.getByText('Nothing to do right now')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('viewer-help'));
    expect(mockPush).toHaveBeenCalledWith('/help');
  });
});

describe('useInboxItems', () => {
  it('turns open elderly-care alerts into inbox items for the family', async () => {
    await act(() => void useCareElderly.getState().checkMissedDoses());
    const { result } = await renderHook(() => useInboxItems());
    const item = result.current[0];
    expect(item).toMatchObject({ source: 'careElderly', kind: 'alert', urgency: 'high', icon: 'pill', href: `/care-elderly/${EL}/medicines` });
    expect(item.actions.map((a) => a.id)).toEqual(['open', 'ack']);
    await act(() => item.actions[0].onPress());
    expect(mockPush).toHaveBeenCalledWith(`/care-elderly/${EL}/medicines`);
    expect(result.current).toHaveLength(0);
  });

  it('marks urgent help requests and lets the family acknowledge them', async () => {
    await as('helper');
    await act(() => void useCareElderly.getState().needsHelpNow(EL));
    await as('owner');
    const { result } = await renderHook(() => useInboxItems());
    const help = result.current.find((i) => i.urgency === 'urgent');
    expect(help?.icon).toBe('siren');
    await act(() => help?.actions.find((a) => a.id === 'ack')?.onPress());
    expect(result.current.some((i) => i.urgency === 'urgent')).toBe(false);
  });

  it('is empty for the helper and the viewer', async () => {
    await act(() => void useCareElderly.getState().checkMissedDoses());
    await as('helper');
    const { result } = await renderHook(() => useInboxItems());
    expect(result.current).toEqual([]);
    await as('viewer');
    expect(result.current).toEqual([]);
  });

  it('picks an icon from where the alert points', () => {
    const base = { id: 'a', source: 'careElderly', severity: 'warning', icon: '', title: '', createdAt: '', acknowledgedBy: [] } as const;
    expect(alertIcon({ ...base, href: '/care-elderly/x/readings' })).toBe('pulse');
    expect(alertIcon({ ...base, href: '/care-elderly/x' })).toBe('alert');
  });
});
