import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { useAlerts } from '@/core/alerts/store';
import { registerShoppingAdder } from '@/core/contracts/shopping';
import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { CareSection } from '../section';
import { AppointmentsScreen } from '../screens/AppointmentsScreen';
import { ElderlyDetailScreen } from '../screens/ElderlyDetailScreen';
import { ElderlyListScreen } from '../screens/ElderlyListScreen';
import { MealsScreen } from '../screens/MealsScreen';
import { MedicinesScreen } from '../screens/MedicinesScreen';
import { ProfileFormScreen } from '../screens/ProfileFormScreen';
import { ReadingsScreen } from '../screens/ReadingsScreen';
import { RoutinesScreen } from '../screens/RoutinesScreen';
import { DEMO_ELDERLY_ID } from '../seed';
import { useCareElderly } from '../store';
import { useTodayItems } from '../today';

const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  router: { push: (...a: unknown[]) => mockPush(...a), replace: (...a: unknown[]) => mockReplace(...a), back: jest.fn() },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ id: 'el_ahma' }),
}));
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: false, assets: [{ uri: 'file:///pill.jpg' }] })),
  launchCameraAsync: jest.fn(async () => ({ canceled: true, assets: null })),
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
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
  mockReplace.mockClear();
  registerShoppingAdder(() => 'shop');
});
afterAll(() => resetClock());

describe('CareSection', () => {
  it('shows elderly care when switched on, and raises missed-dose alerts', async () => {
    await render(<CareSection />);
    expect(screen.getByTestId(`ce-section-${EL}`)).toBeTruthy();
    expect(screen.getByText('1 missed')).toBeTruthy();
    expect(alerts().some((a) => a.icon === '💊')).toBe(true);
    await fireEvent.press(screen.getByTestId(`ce-section-${EL}`));
    expect(mockPush).toHaveBeenCalledWith(`/care-elderly/${EL}`);
  });

  it('renders nothing when elderly care is off', async () => {
    await act(() => useSession.getState().updateHousehold({ care: { elderly: false, children: true, pets: true } }));
    const { toJSON } = await render(<CareSection />);
    expect(toJSON()).toBeNull();
  });
});

describe('ElderlyListScreen', () => {
  it('lists people and lets employers add one', async () => {
    await render(<ElderlyListScreen />);
    expect(screen.getByText('Ah Ma')).toBeTruthy();
    expect(screen.getByTestId('ce-disclaimer')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('ce-add-person'));
    expect(mockPush).toHaveBeenCalledWith('/care-elderly/new');
  });
  it('hides "add" from the helper', async () => {
    await as('helper');
    await render(<ElderlyListScreen />);
    expect(screen.queryByTestId('ce-add-person')).toBeNull();
  });
});

describe('ProfileFormScreen', () => {
  it('validates and saves a new profile', async () => {
    await render(<ProfileFormScreen />);
    await fireEvent.press(screen.getByTestId('ce-save-profile'));
    expect(screen.getByTestId('ce-error')).toHaveTextContent('Please enter a name.');
    await fireEvent.changeText(screen.getByTestId('ce-name'), 'Ah Gong');
    await fireEvent.changeText(screen.getByTestId('ce-conditions'), 'Gout, high BP');
    await fireEvent.press(screen.getByTestId('ce-diet-lowSalt'));
    await fireEvent.press(screen.getByTestId('ce-save-profile'));
    const created = useCareElderly.getState().profiles.find((p) => p.name === 'Ah Gong');
    expect(created).toMatchObject({ conditions: ['Gout', 'high BP'], diets: ['lowSalt'] });
    expect(mockReplace).toHaveBeenCalledWith(`/care-elderly/${created?.id}`);
  });
  it('edits an existing profile and blocks non-employers', async () => {
    const { unmount } = await render(<ProfileFormScreen elderlyId={EL} />);
    await fireEvent.changeText(screen.getByTestId('ce-clinic-phone'), 'not a phone');
    await fireEvent.press(screen.getByTestId('ce-save-profile'));
    expect(screen.getByTestId('ce-error')).toHaveTextContent(/valid phone/);
    await unmount();
    await as('helper');
    await render(<ProfileFormScreen elderlyId={EL} />);
    expect(screen.queryByTestId('ce-save-profile')).toBeNull();
  });
});

describe('ElderlyDetailScreen', () => {
  it('shows the profile, and "Needs help now" alerts everyone and shows 995', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await as('helper');
    await render(<ElderlyDetailScreen elderlyId={EL} />);
    expect(screen.getByText('Penicillin allergy')).toBeTruthy();
    expect(screen.getByTestId('ce-overview')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('ce-needs-help'));
    expect(alerts()[0]).toMatchObject({ severity: 'urgent', title: 'Ah Ma needs help now (Siti)' });
    await fireEvent.press(screen.getByTestId('ce-call-995'));
    expect(open).toHaveBeenCalledWith('tel:995');
    await fireEvent.press(screen.getByTestId('ce-call-clinic'));
    expect(open).toHaveBeenCalledWith('tel:+6566436969');
    await fireEvent.press(screen.getByTestId('ce-seg-log'));
    await fireEvent.press(screen.getByTestId('ce-go-readings'));
    expect(mockPush).toHaveBeenCalledWith(`/care-elderly/${EL}/readings`);
    await fireEvent.press(screen.getByTestId('ce-seg-profile'));
    expect(screen.queryByTestId('ce-edit-profile')).toBeNull();
    open.mockRestore();
  });

  it('records one-tap faces and reports an incident to the family', async () => {
    await as('helper');
    await render(<ElderlyDetailScreen elderlyId={EL} initialSegment="log" />);
    await fireEvent.press(screen.getByTestId('ce-face-mood-3'));
    expect(useCareElderly.getState().wellbeing.find((w) => w.dateKey === '2026-11-19')?.mood).toBe(3);
    await fireEvent.press(screen.getByTestId('ce-incident-open'));
    await fireEvent.press(screen.getByTestId('ce-incident-dizziness'));
    await fireEvent.changeText(screen.getByTestId('ce-incident-note'), 'After standing up');
    await fireEvent.press(screen.getByTestId('ce-incident-report'));
    expect(alerts()[0]).toMatchObject({ severity: 'warning', title: 'Ah Ma felt dizzy', body: 'After standing up' });
    expect(screen.getByText('Family has been told')).toBeTruthy();
  });

  it('is read-only for the viewer', async () => {
    await as('viewer');
    await render(<ElderlyDetailScreen elderlyId={EL} />);
    expect(screen.queryByTestId('ce-needs-help')).toBeNull();
    await fireEvent.press(screen.getByTestId('ce-seg-log'));
    expect(screen.queryByTestId('ce-face-mood-1')).toBeNull();
    expect(screen.queryByTestId('ce-incident-open')).toBeNull();
    expect(screen.queryByTestId('ce-go-readings')).toBeNull();
    await fireEvent.press(screen.getByTestId('ce-seg-schedule'));
    expect(screen.queryByTestId('ce-give-med_amlodipine-08:00')).toBeNull();
    expect(screen.queryByTestId('ce-remind')).toBeNull();
  });

  it('shows not found for an unknown person', async () => {
    await render(<ElderlyDetailScreen elderlyId="nope" />);
    expect(screen.getByText('Not found.')).toBeTruthy();
  });
});

describe('MedicinesScreen', () => {
  it('lets the helper mark a dose Given and request a refill', async () => {
    await as('helper');
    await render(<MedicinesScreen elderlyId={EL} />);
    expect(screen.queryByTestId('ce-add-med')).toBeNull();
    await fireEvent.press(screen.getByTestId('ce-give-med_amlodipine-08:00'));
    expect(screen.queryByTestId('ce-give-med_amlodipine-08:00')).toBeNull();
    expect(within(screen.getByTestId('ce-dose-med_amlodipine-08:00')).getByText('Given 14:00')).toBeTruthy();
    expect(screen.getByTestId('ce-stock-med_amlodipine')).toHaveTextContent(/7 left/);
    expect(screen.getByText('On shopping list')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('ce-stockcard-med_amlodipine'));
    expect(screen.queryByTestId('ce-stop-med_amlodipine')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('ce-refill-count-med_amlodipine'), '30');
    await fireEvent.press(screen.getByTestId('ce-refill-med_amlodipine'));
    expect(useCareElderly.getState().medications.find((m) => m.id === 'med_amlodipine')?.stock).toBe(30);
  });

  it('shows dose status only to the viewer', async () => {
    await as('viewer');
    await render(<MedicinesScreen elderlyId={EL} />);
    expect(screen.queryByTestId('ce-give-med_amlodipine-08:00')).toBeNull();
    expect(within(screen.getByTestId('ce-dose-med_amlodipine-08:00')).getByText('Missed')).toBeTruthy();
    expect(screen.queryByTestId('ce-add-med-open')).toBeNull();
  });

  it('lets an employer add a medicine with a photo', async () => {
    await render(<MedicinesScreen elderlyId={EL} />);
    await fireEvent.press(screen.getByTestId('ce-add-med-open'));
    await fireEvent.press(screen.getByTestId('ce-med-save'));
    expect(screen.getByTestId('ce-med-error')).toHaveTextContent('Please enter a name.');
    await fireEvent.changeText(screen.getByTestId('ce-med-name'), 'Vitamin D');
    await fireEvent.changeText(screen.getByTestId('ce-med-dose'), '1 capsule');
    await fireEvent.press(screen.getByTestId('ce-time-12:00'));
    await fireEvent.press(screen.getByTestId('ce-food-before'));
    await fireEvent.changeText(screen.getByTestId('ce-med-stock'), '30');
    await fireEvent.press(screen.getByTestId('ce-med-photo'));
    await act(async () => {});
    await fireEvent.press(screen.getByTestId('ce-med-save'));
    const med = useCareElderly.getState().medications.find((m) => m.name === 'Vitamin D');
    expect(med).toMatchObject({ times: ['08:00', '12:00'], food: 'before', stock: 30, photoUri: 'file:///pill.jpg' });
    await fireEvent.press(screen.getByTestId(`ce-stockcard-${med?.id}`));
    await fireEvent.press(screen.getByTestId(`ce-stop-${med?.id}`));
    expect(useCareElderly.getState().medications.find((m) => m.id === med?.id)?.active).toBe(false);
  });
});

describe('MealsScreen', () => {
  it('warns when a meal breaks the diet', async () => {
    await as('helper');
    await render(<MealsScreen elderlyId={EL} />);
    await fireEvent.changeText(screen.getByTestId('ce-meal-text'), 'Fried bee hoon');
    await fireEvent.press(screen.getByTestId('ce-meal-save'));
    expect(screen.getByTestId('ce-diet-warning')).toHaveTextContent(/Soft food: avoid hard/);
    await fireEvent.press(screen.getByTestId('ce-kind-fluid'));
    await fireEvent.changeText(screen.getByTestId('ce-meal-text'), 'Barley water');
    await fireEvent.press(screen.getByTestId('ce-meal-save'));
    expect(screen.getByText('Please enter how much (ml).')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('ce-meal-amount'), '200');
    await fireEvent.press(screen.getByTestId('ce-meal-save'));
    expect(screen.getByText('450 ml')).toBeTruthy();
  });
});

describe('ReadingsScreen', () => {
  it('draws the trend chart and alerts on an out-of-range reading', async () => {
    await as('helper');
    await render(<ReadingsScreen elderlyId={EL} />);
    expect(screen.getByTestId('ce-chart')).toBeTruthy();
    expect(screen.queryByTestId('ce-th-save')).toBeNull();
    await fireEvent.press(screen.getByTestId('ce-rk-sugar'));
    await fireEvent.changeText(screen.getByTestId('ce-reading-value'), '13,5');
    await fireEvent.press(screen.getByTestId('ce-reading-save'));
    expect(screen.getByTestId('ce-reading-result')).toHaveTextContent(/Above the family's range/);
    expect(alerts()[0]).toMatchObject({ severity: 'warning', body: '13.5 mmol/L' });
    await fireEvent.changeText(screen.getByTestId('ce-reading-value'), 'abc');
    await fireEvent.press(screen.getByTestId('ce-reading-save'));
    expect(screen.getByTestId('ce-reading-error')).toBeTruthy();
  });

  it('lets an employer change the alert limits', async () => {
    await render(<ReadingsScreen elderlyId={EL} />);
    await fireEvent.press(screen.getByTestId('ce-rk-temperature'));
    await fireEvent.changeText(screen.getByTestId('ce-th-temperature-max'), '37.8');
    await fireEvent.press(screen.getByTestId('ce-th-save'));
    expect(useCareElderly.getState().profiles[0].thresholds.temperature).toEqual({ min: 35.5, max: 37.8 });
    expect(screen.getByText('Limits saved')).toBeTruthy();
  });
});

describe('AppointmentsScreen', () => {
  it('ticks off the bring checklist and adds an appointment', async () => {
    await render(<AppointmentsScreen elderlyId={EL} />);
    await fireEvent.press(screen.getByTestId('ce-bring-appt_seed_1-bring-nric'));
    expect(useCareElderly.getState().appointments[0].checklist[0].done).toBe(true);
    expect(screen.getByText('1/4')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('ce-add-appt-open'));
    await fireEvent.changeText(screen.getByTestId('ce-appt-clinic'), 'Changi General Hospital');
    await fireEvent.changeText(screen.getByTestId('ce-appt-date'), '2026-13-01');
    await fireEvent.press(screen.getByTestId('ce-appt-save'));
    expect(screen.getByTestId('ce-appt-error')).toHaveTextContent(/real date/);
    await fireEvent.changeText(screen.getByTestId('ce-appt-date'), '2026-12-01');
    await fireEvent.press(screen.getByTestId('ce-place-hospital'));
    await fireEvent.press(screen.getByTestId('ce-appt-save'));
    expect(useCareElderly.getState().appointments.find((a) => a.clinicName === 'Changi General Hospital')).toMatchObject({ place: 'hospital' });
  });

  it('lets the helper tick but not add', async () => {
    await as('helper');
    await render(<AppointmentsScreen elderlyId={EL} />);
    expect(screen.queryByTestId('ce-add-appt-open')).toBeNull();
    await fireEvent.press(screen.getByTestId('ce-attended-appt_seed_1'));
    expect(screen.getByText('No upcoming appointments.')).toBeTruthy();
  });
});

describe('RoutinesScreen', () => {
  it('adds a routine from a template and the helper marks it done', async () => {
    await render(<RoutinesScreen elderlyId={EL} />);
    await fireEvent.press(screen.getByTestId('ce-add-routine-open'));
    await fireEvent.press(screen.getByTestId('ce-rkind-physio'));
    await fireEvent.changeText(screen.getByTestId('ce-routine-note'), 'Knee bends');
    await fireEvent.press(screen.getByTestId('ce-routine-save'));
    expect(useCareElderly.getState().routines.some((r) => r.kind === 'physio' && r.time === '15:00')).toBe(true);
    await as('helper');
    await fireEvent.press(screen.getByTestId('ce-routine-done-rt_seed_walk'));
    expect(screen.queryByTestId('ce-routine-done-rt_seed_walk')).toBeNull();
  });
});

describe('useTodayItems', () => {
  it("lists today's doses, routines and appointments with working onComplete", async () => {
    await as('helper');
    const { result } = await renderHook(() => useTodayItems());
    const items = result.current;
    expect(items.every((i) => i.source === 'careElderly')).toBe(true);
    const amlo = items.find((i) => i.id.includes('med_amlodipine'));
    expect(amlo).toMatchObject({ time: '08:00', status: 'todo', urgent: true });
    expect(items.find((i) => i.id.includes('med_metformin@2026-11-19T08:00'))?.status).toBe('done');
    expect(items.filter((i) => i.id.startsWith('careElderly:routine:'))).toHaveLength(2);
    await act(() => amlo?.onComplete?.());
    expect(result.current.find((i) => i.id === amlo?.id)?.status).toBe('done');
    const walk = result.current.find((i) => i.id.includes('rt_seed_walk'));
    await act(() => walk?.onComplete?.());
    expect(result.current.find((i) => i.id === walk?.id)?.status).toBe('done');
  });

  it('includes an appointment on its day and offers no onComplete to the viewer', async () => {
    setClock(() => new Date(2026, 10, 22, 8, 0));
    await as('helper');
    const { result } = await renderHook(() => useTodayItems());
    const appt = result.current.find((i) => i.id.startsWith('careElderly:appt:'));
    expect(appt).toMatchObject({ time: '09:30', title: 'Tampines Polyclinic' });
    await act(() => appt?.onComplete?.());
    expect(result.current.find((i) => i.id === appt?.id)?.status).toBe('done');
    await as('viewer');
    expect(result.current.every((i) => i.onComplete === undefined)).toBe(true);
  });

  it('is empty when elderly care is off', async () => {
    await act(() => useSession.getState().updateHousehold({ care: { elderly: false, children: false, pets: false } }));
    const { result } = await renderHook(() => useTodayItems());
    expect(result.current).toEqual([]);
  });
});
