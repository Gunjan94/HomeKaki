import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { useAlerts } from '@/core/alerts/store';
import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { LeaveScreen } from '../screens/LeaveScreen';
import { ProposeScreen } from '../screens/ProposeScreen';
import { RestHomeScreen } from '../screens/RestHomeScreen';
import { RestSettingsScreen } from '../screens/RestSettingsScreen';
import { useRest } from '../store';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  router: { push: (...a: unknown[]) => mockPush(...a), back: jest.fn() },
  Stack: { Screen: () => null },
}));
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: false, assets: [{ uri: 'file:///mc.jpg' }] })),
}));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  const { createContext } = jest.requireActual('react');
  return {
    SafeAreaView: View, SafeAreaProvider: View, SafeAreaInsetsContext: createContext(null),
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

const NOW = new Date(2026, 10, 19, 10, 0, 0); // Thu 19 Nov 2026

beforeAll(() => initI18n('en'));
beforeEach(() => {
  setClock(() => NOW);
  resetAllStores();
  mockPush.mockClear();
});
afterAll(() => resetClock());

const as = (id: string) => useSession.getState().switchMember(id);

describe('RestHomeScreen', () => {
  it('shows this month with the approved swap, the pending proposal, upcoming leave and the notes', async () => {
    await render(<RestHomeScreen />);
    expect(screen.getByTestId('rest-today')).toHaveTextContent('Today: Working day');
    expect(screen.getByTestId('rest-day-2026-11-21')).toHaveTextContent(/Saturday, 21 Nov.*Rest day/);
    expect(screen.queryByTestId('rest-day-2026-11-22')).toBeNull();
    expect(screen.getByTestId('rest-day-2026-11-07')).toHaveTextContent(/On leave/);
    expect(screen.getByTestId('proposal-rp_demo_pending')).toBeTruthy();
    expect(screen.getByTestId('leave-lv_demo_home')).toHaveTextContent(/Home leave.*14 days/);
    expect(screen.getByTestId('rest-disclaimer')).toHaveTextContent(/not legal advice/);
    expect(screen.getByTestId('rest-later')).toHaveTextContent(/compensation tracking arrive in a later version/);
    await fireEvent.press(screen.getByTestId('rest-open-leave'));
    expect(mockPush).toHaveBeenCalledWith('/rest/leave');
  });

  it('lets the owner approve a pending proposal from home', async () => {
    await render(<RestHomeScreen />);
    await fireEvent.press(screen.getByTestId('proposal-rp_demo_pending-approve'));
    expect(useRest.getState().proposals.find((p) => p.id === 'rp_demo_pending')?.status).toBe('approved');
    expect(screen.queryByTestId('proposal-rp_demo_pending')).toBeNull();
  });

  it('explains why an approval that no longer fits is refused', async () => {
    useRest.getState().addLeave({ type: 'annual', from: '2026-12-02', to: '2026-12-02' }, { id: DEMO_IDS.owner, role: 'owner' });
    await render(<RestHomeScreen />);
    await fireEvent.press(screen.getByTestId('proposal-rp_demo_pending-approve'));
    expect(useRest.getState().proposals.find((p) => p.id === 'rp_demo_pending')?.status).toBe('pending');
    expect(screen.getByTestId('proposal-rp_demo_pending-error')).toHaveTextContent('That day is during leave.');
  });

  it('hides approve buttons from the helper and viewer', async () => {
    as(DEMO_IDS.helper);
    await render(<RestHomeScreen />);
    expect(screen.queryByTestId('proposal-rp_demo_pending-approve')).toBeNull();
    expect(screen.getByTestId('proposal-rp_demo_pending-withdraw')).toBeTruthy();
  });
});

describe('RestSettingsScreen', () => {
  it('lets the owner change the full rest day and syncs the household', async () => {
    await render(<RestSettingsScreen />);
    await fireEvent.press(screen.getByTestId('full-day-6'));
    await fireEvent.press(screen.getByTestId('rest-save'));
    expect(useRest.getState().settings.pattern).toEqual({ kind: 'full', dayOfWeek: 6 });
    expect(useSession.getState().household?.restDayOfWeek).toBe(6);
    expect(screen.getByTestId('rest-current-pattern')).toHaveTextContent('Full day every Saturday');
  });

  it('configures two half days and blocks the same day twice', async () => {
    await render(<RestSettingsScreen />);
    await fireEvent.press(screen.getByTestId('mode-half'));
    await fireEvent.press(screen.getByTestId('half-b-3'));
    expect(screen.getByTestId('rest-same-day')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('half-b-6'));
    await fireEvent.press(screen.getByTestId('half-b-am'));
    await fireEvent.press(screen.getByTestId('rest-save'));
    expect(useRest.getState().settings.pattern).toEqual({
      kind: 'halfDays', halves: [{ dayOfWeek: 3, part: 'pm' }, { dayOfWeek: 6, part: 'am' }],
    });
    expect(screen.getByTestId('rest-current-pattern')).toHaveTextContent('Half day Wednesday Afternoon and half day Saturday Morning');
  });

  it('is read-only for the helper', async () => {
    as(DEMO_IDS.helper);
    await render(<RestSettingsScreen />);
    expect(screen.getByTestId('rest-settings-readonly')).toBeTruthy();
    expect(screen.queryByTestId('rest-save')).toBeNull();
  });
});

describe('ProposeScreen', () => {
  it('lets the helper propose a swap with a note and alerts the family', async () => {
    as(DEMO_IDS.helper);
    await render(<ProposeScreen />);
    await fireEvent.press(screen.getByTestId('propose-open'));
    await fireEvent.press(screen.getByTestId('from-2026-12-06'));
    await fireEvent.press(screen.getByTestId('to-2026-12-08'));
    await fireEvent.changeText(screen.getByTestId('propose-note'), 'Mau ke gereja');
    await fireEvent.press(screen.getByTestId('propose-submit'));
    expect(screen.getByTestId('propose-message')).toHaveTextContent('Sent. Your employer will reply.');
    expect(useRest.getState().proposals[0]).toMatchObject({ date: '2026-12-06', swapTo: '2026-12-08', note: { text: 'Mau ke gereja', lang: 'id' } });
    expect(useAlerts.getState().alerts[0].source).toBe('rest');
  });

  it('shows a validation error for a duplicate pending proposal', async () => {
    as(DEMO_IDS.helper);
    await render(<ProposeScreen />);
    await fireEvent.press(screen.getByTestId('propose-open'));
    await fireEvent.press(screen.getByTestId('from-2026-11-29'));
    await fireEvent.press(screen.getByTestId('to-2026-11-30'));
    await fireEvent.press(screen.getByTestId('propose-submit'));
    expect(screen.getByTestId('propose-message')).toHaveTextContent('There is already a proposal waiting for that day.');
  });

  it('lets the helper ask for an extra rest day', async () => {
    as(DEMO_IDS.helper);
    await render(<ProposeScreen />);
    await fireEvent.press(screen.getByTestId('propose-open'));
    await fireEvent.press(screen.getByTestId('mode-plan'));
    await fireEvent.press(screen.getByTestId('plan-2026-11-27'));
    await fireEvent.press(screen.getByTestId('propose-submit'));
    expect(useRest.getState().proposals[0]).toMatchObject({ date: '2026-11-27', status: 'pending' });
    expect(useRest.getState().proposals[0].swapTo).toBeUndefined();
  });

  it('shows the list read-only for employers with approve/decline', async () => {
    await render(<ProposeScreen />);
    expect(screen.getByTestId('propose-readonly')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('proposal-rp_demo_pending-decline'));
    expect(useRest.getState().proposals.find((p) => p.id === 'rp_demo_pending')?.status).toBe('declined');
  });
});

describe('LeaveScreen', () => {
  it('shows the yearly summary and lets the helper record medical leave with a photo', async () => {
    as(DEMO_IDS.helper);
    await render(<LeaveScreen />);
    expect(screen.getByTestId('leave-summary-medical')).toHaveTextContent(/1 day/);
    expect(screen.getByTestId('leave-summary-home')).toHaveTextContent(/14 days/);
    await fireEvent.press(screen.getByTestId('leave-add'));
    await fireEvent.press(screen.getByTestId('leave-type-medical'));
    await fireEvent.changeText(screen.getByTestId('leave-from'), '2026-11-20');
    await fireEvent.changeText(screen.getByTestId('leave-to'), '2026-11-21');
    await fireEvent.press(screen.getByTestId('leave-photo'));
    await waitFor(() => expect(screen.getByText(/Document photo attached/)).toBeTruthy());
    await fireEvent.press(screen.getByTestId('leave-submit'));
    expect(useRest.getState().leave[0]).toMatchObject({ type: 'medical', from: '2026-11-20', to: '2026-11-21', status: 'pending', photoUri: 'file:///mc.jpg' });
    expect(screen.getByTestId('leave-message')).toHaveTextContent('Saved.');
  });

  it('shows errors for bad dates', async () => {
    await render(<LeaveScreen />);
    await fireEvent.press(screen.getByTestId('leave-add'));
    await fireEvent.changeText(screen.getByTestId('leave-to'), '2026-11-01');
    await fireEvent.press(screen.getByTestId('leave-submit'));
    expect(screen.getByTestId('leave-message')).toHaveTextContent('The last day is before the first day.');
  });

  it('is read-only for the viewer', async () => {
    as(DEMO_IDS.viewer);
    await render(<LeaveScreen />);
    expect(screen.getByTestId('leave-readonly')).toBeTruthy();
    expect(screen.queryByTestId('leave-add')).toBeNull();
    expect(screen.queryByTestId('leave-submit')).toBeNull();
    expect(screen.queryByTestId('leave-lv_demo_home-withdraw')).toBeNull();
  });
});

describe('helper flows from the rest home', () => {
  it('opens the swap sheet, sends a proposal and lists it as pending', async () => {
    as(DEMO_IDS.helper);
    await render(<RestHomeScreen />);
    expect(screen.queryByTestId('propose-submit')).toBeNull();
    await fireEvent.press(screen.getByTestId('rest-propose-open'));
    expect(screen.getByTestId('propose-submit')).toBeDisabled();
    await fireEvent.press(screen.getByTestId('from-2026-12-06'));
    await fireEvent.press(screen.getByTestId('to-2026-12-09'));
    await fireEvent.press(screen.getByTestId('propose-submit'));
    expect(screen.queryByTestId('propose-submit')).toBeNull();
    const created = useRest.getState().proposals[0];
    expect(created).toMatchObject({ date: '2026-12-06', swapTo: '2026-12-09', status: 'pending' });
    expect(screen.getByTestId(`proposal-${created.id}`)).toHaveTextContent(/Sunday, 6 Dec → Wednesday, 9 Dec/);
  });

  it('shows the next rest day as the approved swap', async () => {
    await render(<RestHomeScreen />);
    expect(screen.getByTestId('rest-next')).toHaveTextContent('Saturday, 21 Nov');
    expect(screen.getByTestId('rest-summary')).toHaveTextContent(/Swapped from Sunday, 22 Nov/);
    expect(screen.queryByTestId('rest-propose-open')).toBeNull();
  });

  it('removes an attached photo before saving leave', async () => {
    as(DEMO_IDS.helper);
    await render(<LeaveScreen />);
    await fireEvent.press(screen.getByTestId('leave-add'));
    await fireEvent.press(screen.getByTestId('leave-photo'));
    await waitFor(() => expect(screen.getByTestId('leave-photo-remove')).toBeTruthy());
    await fireEvent.press(screen.getByTestId('leave-photo-remove'));
    expect(screen.getByTestId('leave-photo')).toBeTruthy();
  });
});
