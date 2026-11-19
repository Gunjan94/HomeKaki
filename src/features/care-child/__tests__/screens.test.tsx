import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';

import { useAlerts } from '@/core/alerts/store';
import { registerTaskCreator } from '@/core/contracts/tasks';
import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { CareSection } from '../section';
import { BabyLogScreen } from '../screens/BabyLogScreen';
import { ChildDetailScreen } from '../screens/ChildDetailScreen';
import { ChildEditScreen } from '../screens/ChildEditScreen';
import { ChildListScreen } from '../screens/ChildListScreen';
import { TimetableScreen } from '../screens/TimetableScreen';
import { useCareChild } from '../store';
import { useTodayItems } from '../today';

const mockParams: { current: Record<string, string> } = { current: {} };
const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn() };
jest.mock('expo-router', () => ({
  get router() { return mockRouter; },
  useLocalSearchParams: () => mockParams.current,
  Stack: { Screen: () => null },
}));
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: false, assets: [{ uri: 'file:///photo.jpg' }] })),
}));

const as = (memberId: string) => act(() => useSession.getState().switchMember(memberId));

beforeAll(() => initI18n('en'));
beforeEach(() => {
  setClock(() => new Date(2026, 10, 19, 13, 40));
  resetAllStores();
  mockParams.current = {};
  jest.clearAllMocks();
});
afterAll(() => {
  resetClock();
  registerTaskCreator(() => null);
});

describe('CareSection', () => {
  it('renders the children when child care is on', async () => {
    await render(<CareSection />);
    expect(screen.getByText('Chloe')).toBeTruthy();
    expect(screen.getByText('Lucas')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Open Chloe'));
    expect(mockRouter.push).toHaveBeenCalledWith('/care-child/ch_chloe');
  });

  it('renders nothing when child care is off', async () => {
    await act(() => useSession.getState().updateHousehold({ care: { elderly: true, children: false, pets: true } }));
    const { toJSON } = await render(<CareSection />);
    expect(toJSON()).toBeNull();
  });

  it('shows the latest check-in status', async () => {
    await act(() => { useCareChild.getState().checkIn('ch_chloe', 'pickedUp', { id: DEMO_IDS.helper, role: 'helper' }); });
    await render(<CareSection />);
    expect(screen.getByText('Last: Picked up at 13:40')).toBeTruthy();
  });
});

describe('useTodayItems', () => {
  it('returns care-child items when enabled and none when off', async () => {
    const { result, rerender } = await renderHook(() => useTodayItems());
    expect(result.current.length).toBeGreaterThan(0);
    expect(result.current.every((i) => i.source === 'careChild')).toBe(true);
    await act(() => useSession.getState().updateHousehold({ care: { elderly: false, children: false, pets: false } }));
    await rerender({});
    expect(result.current).toEqual([]);
  });
});

describe('ChildDetailScreen', () => {
  it('lets the helper tap "Picked up" and notifies parents with the time', async () => {
    await as(DEMO_IDS.helper);
    mockParams.current = { id: 'ch_chloe' };
    await render(<ChildDetailScreen />);
    await fireEvent.press(screen.getByTestId('cc-picked-up'));
    expect(useAlerts.getState().alerts[0].title).toBe('Chloe picked up at 13:40');
    expect(screen.getByText('Parents notified')).toBeTruthy();
    expect(screen.queryByTestId('cc-edit')).toBeNull();
  });

  it('blocks a collector who is not on the pick-up allow-list', async () => {
    await as(DEMO_IDS.helper);
    mockParams.current = { id: 'ch_chloe' };
    await render(<ChildDetailScreen />);
    await fireEvent.changeText(screen.getByTestId('cc-collected-by'), 'Uncle Bob');
    await fireEvent.press(screen.getByTestId('cc-picked-up'));
    expect(screen.getByText('Uncle Bob is not on the pick-up list')).toBeTruthy();
    expect(useAlerts.getState().alerts).toHaveLength(0);
  });

  it('shows the allow-list, PE day and allergy warnings', async () => {
    mockParams.current = { id: 'ch_chloe' };
    await render(<ChildDetailScreen />);
    expect(screen.getByText('Grace Tan (Aunt)')).toBeTruthy();
    expect(screen.getByText('👟 PE attire today')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('cc-meal-text'), 'Satay skewers');
    expect(screen.getByText('⚠️ Allergy: Peanut')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('cc-meal-add'));
    expect(screen.getAllByText('⚠️ Allergy: Peanut').length).toBeGreaterThan(0);
    expect(useCareChild.getState().meals.some((m) => m.text === 'Satay skewers')).toBe(true);
  });

  it('lets the helper ask a parent to sign a form', async () => {
    await as(DEMO_IDS.helper);
    mockParams.current = { id: 'ch_chloe' };
    await render(<ChildDetailScreen />);
    await fireEvent.press(screen.getByTestId('cc-ask-si_form'));
    expect(useAlerts.getState().alerts[0]).toMatchObject({ title: 'Chloe: a parent is needed', body: 'Sign learning journey consent form' });
    expect(screen.getByText(/Parent asked/)).toBeTruthy();
  });

  it('sends a daily note with a photo, and hides the composer when parents switch it off', async () => {
    await as(DEMO_IDS.helper);
    mockParams.current = { id: 'ch_chloe' };
    await render(<ChildDetailScreen />);
    await fireEvent.changeText(screen.getByTestId('cc-note-text'), 'Ate well, finished homework');
    await fireEvent.press(screen.getByText('Add photo'));
    await fireEvent.press(screen.getByTestId('cc-note-send'));
    expect(useCareChild.getState().dailyNotes[0]).toMatchObject({ text: 'Ate well, finished homework', photoUri: 'file:///photo.jpg' });
    expect(screen.getByText('Note sent')).toBeTruthy();

    await as(DEMO_IDS.owner);
    await fireEvent.press(screen.getByTestId('cc-notes-toggle'));
    await as(DEMO_IDS.helper);
    expect(screen.queryByTestId('cc-note-text')).toBeNull();
    expect(screen.getByTestId('cc-notes-off')).toBeTruthy();
  });

  it('is read-only for the viewer', async () => {
    await as(DEMO_IDS.viewer);
    mockParams.current = { id: 'ch_chloe' };
    await render(<ChildDetailScreen />);
    expect(screen.queryByTestId('cc-picked-up')).toBeNull();
    expect(screen.queryByTestId('cc-meal-add')).toBeNull();
    expect(screen.queryByTestId('cc-routine-add')).toBeNull();
    expect(screen.queryByTestId('cc-appt-add')).toBeNull();
    expect(screen.queryByTestId('cc-notes-toggle')).toBeNull();
  });

  it('lets the owner add a routine and an appointment', async () => {
    mockParams.current = { id: 'ch_chloe' };
    await render(<ChildDetailScreen />);
    await fireEvent.press(screen.getByTestId('cc-routine-kind-screenTime'));
    await fireEvent.changeText(screen.getByTestId('cc-routine-time'), '20:00');
    await fireEvent.press(screen.getByTestId('cc-routine-add'));
    expect(screen.getByText('Please check: Minutes')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('cc-routine-minutes'), '45');
    await fireEvent.press(screen.getByTestId('cc-routine-add'));
    expect(useCareChild.getState().routines.some((r) => r.kind === 'screenTime' && r.minutes === 45 && r.time === '20:00')).toBe(true);

    await fireEvent.changeText(screen.getByTestId('cc-appt-text'), 'Flu jab');
    await fireEvent.changeText(screen.getByTestId('cc-appt-date'), '2026-11-25');
    await fireEvent.changeText(screen.getByTestId('cc-appt-time'), '10:15');
    await fireEvent.press(screen.getByTestId('cc-appt-add'));
    expect(screen.getByText('Flu jab')).toBeTruthy();
  });

  it('shows not found for an unknown child', async () => {
    mockParams.current = { id: 'nope' };
    await render(<ChildDetailScreen />);
    expect(screen.getByText('Not found')).toBeTruthy();
  });
});

describe('ChildEditScreen', () => {
  it('validates and saves a new child with a pick-up allow-list', async () => {
    await render(<ChildEditScreen />);
    await fireEvent.press(screen.getByTestId('cc-save'));
    expect(screen.getByText(/Please check: Name, Date of birth/)).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('cc-name'), 'Mia');
    await fireEvent.changeText(screen.getByTestId('cc-dob'), '2023-01-15');
    await fireEvent.changeText(screen.getByTestId('cc-allergies'), 'egg, Egg, milk');
    await fireEvent.changeText(screen.getByTestId('cc-pickup-name'), 'Grace');
    await fireEvent.changeText(screen.getByTestId('cc-pickup-rel'), 'Aunt');
    await fireEvent.changeText(screen.getByTestId('cc-pickup-phone'), '90001111');
    await fireEvent.press(screen.getByTestId('cc-pickup-add'));
    await fireEvent.press(screen.getByTestId('cc-save'));
    const mia = useCareChild.getState().children.find((c) => c.name === 'Mia');
    expect(mia).toMatchObject({ allergies: ['egg', 'milk'], pickupAllowList: [{ name: 'Grace', relationship: 'Aunt', phone: '90001111' }] });
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('edits an existing child', async () => {
    mockParams.current = { id: 'ch_chloe' };
    await render(<ChildEditScreen />);
    await fireEvent.changeText(screen.getByTestId('cc-name'), 'Chloe Tan');
    await fireEvent.press(screen.getByTestId('cc-save'));
    expect(useCareChild.getState().children[0].name).toBe('Chloe Tan');
  });

  it('is forbidden for the helper', async () => {
    await as(DEMO_IDS.helper);
    await render(<ChildEditScreen />);
    expect(screen.getByText("You don't have permission to do this")).toBeTruthy();
  });
});

describe('ChildListScreen', () => {
  it('lists children and offers add only to employers', async () => {
    await render(<ChildListScreen />);
    await fireEvent.press(screen.getByTestId('cc-add-child'));
    expect(mockRouter.push).toHaveBeenCalledWith('/care-child/edit');
    await as(DEMO_IDS.helper);
    expect(screen.queryByTestId('cc-add-child')).toBeNull();
  });
});

describe('TimetableScreen', () => {
  it('adds an entry and creates a weekly task through the tasks contract', async () => {
    const created = jest.fn(() => 'task_1');
    registerTaskCreator(created);
    await render(<TimetableScreen />);
    await fireEvent.press(screen.getByTestId('cc-tt-kind-tuition'));
    await fireEvent.press(screen.getByTestId('cc-tt-day-1'));
    await fireEvent.press(screen.getByTestId('cc-tt-day-2'));
    await fireEvent.press(screen.getByTestId('cc-tt-day-3'));
    await fireEvent.press(screen.getByTestId('cc-tt-day-4'));
    await fireEvent.changeText(screen.getByTestId('cc-tt-time'), '17:00');
    await fireEvent.changeText(screen.getByTestId('cc-tt-label'), 'English tuition');
    await fireEvent.press(screen.getByTestId('cc-tt-add'));
    expect(created).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Chloe: English tuition', repeat: { kind: 'weekly', daysOfWeek: [5] }, time: '17:00', source: 'careChild',
    }));
    expect(screen.getAllByText('Daily task created')).toHaveLength(2);
    expect(screen.queryByText('✓')).toBeNull();
    await fireEvent.press(screen.getByTestId('cc-tt-create-tasks'));
    expect(screen.getByText('3 daily tasks created')).toBeTruthy();
  });

  it('shows validation errors and hides editing from the helper', async () => {
    await render(<TimetableScreen />);
    await fireEvent.changeText(screen.getByTestId('cc-tt-time'), '7pm');
    await fireEvent.press(screen.getByTestId('cc-tt-add'));
    expect(screen.getByText('Please check: Time (HH:mm)')).toBeTruthy();
    await as(DEMO_IDS.helper);
    expect(screen.queryByTestId('cc-tt-add')).toBeNull();
  });
});

describe('BabyLogScreen', () => {
  it('logs a feed and diapers with one tap and updates totals', async () => {
    await as(DEMO_IDS.helper);
    await render(<BabyLogScreen />);
    expect(screen.getByTestId('cc-total-feeds').props.children.join('')).toContain('2 feeds · 270 ml');
    await fireEvent.press(screen.getByTestId('cc-feed-120'));
    expect(screen.getByTestId('cc-total-feeds').props.children.join('')).toContain('3 feeds · 390 ml');
    await fireEvent.press(screen.getByTestId('cc-diaper-dirty'));
    expect(screen.getByTestId('cc-total-diapers').props.children.join('')).toContain('2 wet · 2 dirty');
  });

  it('starts and ends a nap and alerts on fever', async () => {
    await as(DEMO_IDS.helper);
    await render(<BabyLogScreen />);
    await fireEvent.press(screen.getByTestId('cc-nap-start'));
    expect(screen.getByText('Napping since 13:40')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('cc-nap-end'));
    expect(screen.getByTestId('cc-nap-start')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('cc-temp'), '38,6');
    await fireEvent.press(screen.getByTestId('cc-temp-log'));
    expect(screen.getByText('Fever — parents have been alerted')).toBeTruthy();
    expect(useAlerts.getState().alerts[0].title).toBe('Lucas has a temperature of 38.6°C');
  });

  it('is read-only for the viewer', async () => {
    await as(DEMO_IDS.viewer);
    await render(<BabyLogScreen />);
    expect(screen.queryByTestId('cc-feed-120')).toBeNull();
  });
});
