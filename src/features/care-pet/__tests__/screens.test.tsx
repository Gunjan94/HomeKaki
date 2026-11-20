import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { Linking } from 'react-native';

import { useAlerts } from '@/core/alerts/store';
import { registerShoppingAdder, type ShoppingRequest } from '@/core/contracts/shopping';
import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { ToastProvider } from '@/core/ui/Toast';
import { CareSection } from '../section';
import { DEMO_PET_IDS } from '../seed';
import { HealthScreen } from '../screens/HealthScreen';
import { PetDetailScreen } from '../screens/PetDetailScreen';
import { PetListScreen } from '../screens/PetListScreen';
import { ScheduleScreen } from '../screens/ScheduleScreen';
import { usePetStore } from '../store';

const mockPush = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  router: { push: (...a: unknown[]) => mockPush(...a), back: () => mockBack(), canGoBack: () => true },
  useLocalSearchParams: () => mockParams,
  Stack: { Screen: () => null },
}));
const mockPick = jest.fn();
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: (...a: unknown[]) => mockPick(...a) }));
jest.mock('expo-image', () => {
  const { View } = jest.requireActual('react-native');
  return { Image: (props: object) => <View testID="food-photo" {...props} /> };
});

const as = (memberId: string) => act(() => useSession.getState().switchMember(memberId));
const withToast = (ui: ReactElement) => render(<ToastProvider>{ui}</ToastProvider>);
const pressAdd = (card: string) => fireEvent.press(within(screen.getByTestId(`${card}-header`)).getByText('Add'));
const openSegment = (segment: string) => fireEvent.press(screen.getByTestId(`pet-seg-${segment}`));

beforeAll(() => initI18n('en'));
beforeEach(() => {
  setClock(() => new Date(2026, 10, 19, 9, 0, 0));
  resetAllStores();
  mockPush.mockReset();
  mockParams = {};
});
afterEach(() => {
  resetClock();
  registerShoppingAdder(() => null);
});

describe('CareSection', () => {
  it('shows pets and upcoming reminders, and alerts family of due meds once', async () => {
    await render(<CareSection />);
    expect(screen.getByTestId('care-pet-section')).toBeTruthy();
    expect(screen.getByText('Mochi')).toBeTruthy();
    expect(screen.getByText(/HomeKaki does not give veterinary advice/)).toBeTruthy();
    expect(screen.getByTestId('reminder-pm_heartworm:2026-11-22')).toBeTruthy();
    expect(useAlerts.getState().alerts.map((a) => a.title)).toEqual(['Mochi — Heartworm chewable due 22/11/2026']);
    expect(screen.getByTestId('section-pet-pet_mochi')).toHaveTextContent(/Feed 08:00/);
    await fireEvent.press(screen.getByTestId('section-pet-pet_mochi'));
    expect(mockPush).toHaveBeenCalledWith('/care-pet/pet_mochi');
    await fireEvent.press(screen.getByText('Open'));
    expect(mockPush).toHaveBeenCalledWith('/care-pet');
  });

  it('renders nothing when pets are switched off', async () => {
    await act(() => useSession.getState().updateHousehold({ care: { elderly: true, children: true, pets: false } }));
    await render(<CareSection />);
    expect(screen.queryByTestId('care-pet-section')).toBeNull();
  });
});

describe('PetListScreen', () => {
  it('lets the owner add a pet after fixing validation errors', async () => {
    await render(<PetListScreen />);
    expect(screen.getByTestId('vet-disclaimer')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('add-pet'));
    expect(screen.getByTestId('pet-add-sheet')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('pet-type-cat'));
    await fireEvent.changeText(screen.getByTestId('pet-microchip'), '123');
    await fireEvent.press(screen.getByTestId('pet-save'));
    expect(screen.getAllByText('Please check the highlighted fields').length).toBe(2);
    await fireEvent.changeText(screen.getByTestId('pet-name'), 'Kopi');
    await fireEvent.changeText(screen.getByTestId('pet-microchip'), '900164000999999');
    await fireEvent.changeText(screen.getByTestId('pet-allergies'), 'fish, dairy');
    await fireEvent.press(screen.getByTestId('pet-save'));
    const kopi = usePetStore.getState().pets.find((p) => p.name === 'Kopi');
    expect(kopi).toMatchObject({ type: 'cat', allergies: ['fish', 'dairy'], microchip: '900164000999999' });
    expect(screen.getByText('Kopi')).toBeTruthy();
    expect(screen.queryByTestId('pet-add-sheet')).toBeNull();
    await fireEvent.press(screen.getByTestId(`pet-${kopi?.id}`));
    expect(mockPush).toHaveBeenCalledWith(`/care-pet/${kopi?.id}`);
    await fireEvent.press(screen.getByTestId('open-schedule'));
    expect(mockPush).toHaveBeenCalledWith('/care-pet/schedule');
  });

  it('hides configuration from helpers and viewers', async () => {
    await as(DEMO_IDS.helper);
    await render(<PetListScreen />);
    expect(screen.queryByTestId('add-pet')).toBeNull();
    await fireEvent.press(screen.getByTestId('open-health'));
    expect(mockPush).toHaveBeenCalledWith('/care-pet/health');
  });
});

describe('PetDetailScreen', () => {
  it('helper ticks Fed and the walk on Overview, reports food running low, but cannot edit the profile', async () => {
    const got: ShoppingRequest[] = [];
    registerShoppingAdder((r) => {
      got.push(r);
      return 'shop_1';
    });
    await as(DEMO_IDS.helper);
    mockParams = { id: DEMO_PET_IDS.dog };
    await render(<PetDetailScreen />);
    expect(screen.getByTestId('pet-header')).toHaveTextContent(/Mochi/);
    await fireEvent.press(screen.getByTestId('do-feed:pf_mochi_am:2026-11-19'));
    expect(screen.queryByTestId('do-feed:pf_mochi_am:2026-11-19')).toBeNull();
    expect(usePetStore.getState().feedLogs[0]).toMatchObject({ scheduleId: 'pf_mochi_am', byMemberId: DEMO_IDS.helper });
    expect(within(screen.getByTestId('plan-feed:pf_mochi_am:2026-11-19')).getByText('Fed')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('do-duty:pet_mochi:walk:07:30:2026-11-19'));
    expect(usePetStore.getState().careLogs.some((l) => l.duty === 'walk' && l.slot === '07:30')).toBe(true);
    expect(within(screen.getByTestId('plan-duty:pet_mochi:walk:07:30:2026-11-19')).getByText('Done')).toBeTruthy();
    expect(screen.queryByText(/✓/)).toBeNull();
    await fireEvent.press(screen.getByTestId('low-pf_mochi_am'));
    expect(got[0]).toMatchObject({ name: 'Salmon kibble', category: 'pet', source: 'carePet', requestedBy: DEMO_IDS.helper });
    expect(screen.getByTestId('supply-status')).toHaveTextContent('Added to the shopping list');
    await fireEvent.press(screen.getByTestId('supply-report'));
    expect(got).toHaveLength(1);

    await openSegment('schedule');
    expect(within(screen.getByTestId('feeding-card-header')).queryByText('Add')).toBeNull();
    expect(screen.getByTestId('care-card')).toHaveTextContent(/1 left/);
    await fireEvent.press(screen.getByTestId('groom-done-pg_bath'));
    expect(usePetStore.getState().grooming.find((g) => g.id === 'pg_bath')?.lastDone).toBe('2026-11-19');
    await openSegment('profile');
    expect(screen.queryByTestId('edit-pet')).toBeNull();
  });

  it('helper writes a health note from Overview and sees it in the Log', async () => {
    await as(DEMO_IDS.helper);
    mockParams = { id: DEMO_PET_IDS.dog };
    await withToast(<PetDetailScreen />);
    await fireEvent.press(screen.getByTestId('health-open'));
    expect(screen.getByText("Mochi's health note")).toBeTruthy();
    expect(screen.queryByTestId('health-pet-pet_mochi')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('health-text'), 'Did not finish breakfast');
    await fireEvent.press(screen.getByTestId('health-send'));
    expect(usePetStore.getState().healthNotes[0]).toMatchObject({ petId: DEMO_PET_IDS.dog, symptom: 'notEating', text: 'Did not finish breakfast' });
    expect(screen.getByText('Family has been alerted')).toBeTruthy();
    expect(screen.queryByTestId('health-sheet')).toBeNull();
    await openSegment('log');
    expect(screen.getByText('Did not finish breakfast')).toBeTruthy();
  });

  it('calls the vet from the Overview', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    mockParams = { id: DEMO_PET_IDS.dog };
    await render(<PetDetailScreen />);
    const pet = usePetStore.getState().pets.find((p) => p.id === DEMO_PET_IDS.dog);
    await fireEvent.press(screen.getByTestId('vet-call'));
    expect(open).toHaveBeenCalledWith(`tel:${pet?.vetPhone?.replace(/[^\d+]/g, '')}`);
    open.mockRestore();
  });

  it('owner edits the profile, adds a food photo, a feed, grooming, a licence and an appointment', async () => {
    mockPick.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///kibble.jpg' }] });
    mockParams = { id: DEMO_PET_IDS.dog, segment: 'schedule' };
    await render(<PetDetailScreen />);
    await fireEvent.press(screen.getByTestId('photo-pf_mochi_am'));
    expect(usePetStore.getState().feedings.find((f) => f.id === 'pf_mochi_am')?.photoUri).toBe('file:///kibble.jpg');
    expect(screen.getByLabelText('Photo of Salmon kibble')).toBeTruthy();

    await pressAdd('feeding-card');
    await fireEvent.changeText(screen.getByTestId('feed-food'), 'Chicken-free treats');
    await fireEvent.changeText(screen.getByTestId('feed-portion'), '2 pieces');
    await fireEvent.changeText(screen.getByTestId('feed-time'), '15:00');
    await fireEvent.press(screen.getByTestId('feed-add'));
    expect(usePetStore.getState().feedings.some((f) => f.time === '15:00' && f.portion === '2 pieces')).toBe(true);
    expect(screen.queryByTestId('feeding-card-sheet')).toBeNull();

    await pressAdd('grooming-card');
    await fireEvent.press(screen.getByTestId('groom-kind-nails'));
    await fireEvent.changeText(screen.getByTestId('groom-weeks'), '4');
    await fireEvent.press(screen.getByTestId('groom-add'));
    expect(usePetStore.getState().grooming.some((g) => g.kind === 'nails' && g.everyWeeks === 4)).toBe(true);

    await pressAdd('meds-card');
    await fireEvent.press(screen.getByTestId('med-kind-licence'));
    await fireEvent.changeText(screen.getByTestId('med-name'), 'AVS licence (2nd dog)');
    await fireEvent.changeText(screen.getByTestId('med-due'), '2026-12-01');
    await fireEvent.press(screen.getByTestId('med-add'));
    expect(usePetStore.getState().medications.find((m) => m.name === 'AVS licence (2nd dog)')).toMatchObject({ kind: 'licence', everyDays: 365 });

    await pressAdd('appointments-card');
    await fireEvent.press(screen.getByTestId('appt-add'));
    expect(screen.getAllByText('Please check the highlighted fields').length).toBeGreaterThan(0);
    await fireEvent.changeText(screen.getByTestId('appt-reason'), 'Vaccination');
    await fireEvent.press(screen.getByTestId('appt-add'));
    expect(usePetStore.getState().appointments.find((a) => a.reason === 'Vaccination')?.clinic).toBe('Mount Pleasant Vet Centre (Tampines)');

    await openSegment('profile');
    await fireEvent.press(screen.getByTestId('edit-pet'));
    await fireEvent.changeText(screen.getByTestId('pet-breed'), 'Shiba');
    await fireEvent.press(screen.getByTestId('pet-save'));
    expect(usePetStore.getState().pets.find((p) => p.id === DEMO_PET_IDS.dog)?.breed).toBe('Shiba');
    expect(screen.queryByTestId('pet-edit-sheet')).toBeNull();

    await fireEvent.press(screen.getByTestId('remove-pet'));
    expect(usePetStore.getState().pets.some((p) => p.id === DEMO_PET_IDS.dog)).toBe(false);
    expect(mockBack).toHaveBeenCalled();
  });

  it('is read-only for the viewer and handles unknown pets', async () => {
    await as(DEMO_IDS.viewer);
    mockParams = { id: DEMO_PET_IDS.dog };
    await render(<PetDetailScreen />);
    expect(screen.queryByTestId('do-feed:pf_mochi_am:2026-11-19')).toBeNull();
    expect(screen.queryByTestId('health-open')).toBeNull();
    expect(screen.queryByTestId('supplies-card')).toBeNull();
    await openSegment('profile');
    expect(screen.getByText('View only')).toBeTruthy();
    mockParams = { id: 'nope' };
    await render(<PetDetailScreen />);
    expect(screen.getByText('Pet not found')).toBeTruthy();
  });
});

describe('ScheduleScreen', () => {
  it('ticks today’s entries for the helper', async () => {
    await as(DEMO_IDS.helper);
    await render(<ScheduleScreen />);
    await fireEvent.press(screen.getByTestId('do-feed:pf_bubbles:2026-11-19'));
    expect(screen.queryByTestId('do-feed:pf_bubbles:2026-11-19')).toBeNull();
    expect(usePetStore.getState().feedLogs.map((l) => l.scheduleId)).toEqual(['pf_bubbles']);
    expect(screen.getByText('Bath: Mochi')).toBeTruthy();
    expect(within(screen.getByTestId('plan-feed:pf_bubbles:2026-11-19')).getByText('Fed')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('do-duty:pet_mochi:walk:07:30:2026-11-19'));
    expect(within(screen.getByTestId('plan-duty:pet_mochi:walk:07:30:2026-11-19')).getByText('Done')).toBeTruthy();
    expect(screen.queryByText(/✓/)).toBeNull();
  });
});

describe('HealthScreen', () => {
  it('helper reports an injury and the family gets an urgent alert', async () => {
    await act(() => useSession.getState().setLanguage(DEMO_IDS.helper, 'id'));
    await as(DEMO_IDS.helper);
    await act(() => initI18n('id'));
    await withToast(<HealthScreen />);
    await fireEvent.press(screen.getByTestId('health-open'));
    await fireEvent.press(screen.getByTestId('health-pet-pet_mochi'));
    await fireEvent.press(screen.getByTestId('symptom-other'));
    await fireEvent.press(screen.getByTestId('health-send'));
    expect(useAlerts.getState().alerts).toEqual([]);
    await fireEvent.press(screen.getByTestId('symptom-injury'));
    await fireEvent.changeText(screen.getByTestId('health-text'), 'Kaki depan berdarah');
    await fireEvent.press(screen.getByTestId('health-send'));
    const [alert] = useAlerts.getState().alerts;
    expect(alert).toMatchObject({ severity: 'urgent', title: 'Mochi: Luka', titleLang: 'id', body: 'Kaki depan berdarah', source: 'carePet' });
    expect(screen.getByTestId('toast')).toBeTruthy();
    expect(screen.queryByTestId('health-sheet')).toBeNull();
    expect(screen.getByText('Kaki depan berdarah')).toBeTruthy();
    expect(usePetStore.getState().healthNotes[0].text).toBe('Kaki depan berdarah');
    await act(() => initI18n('en'));
  });

  it('viewer only sees history', async () => {
    await as(DEMO_IDS.viewer);
    await render(<HealthScreen />);
    expect(screen.queryByTestId('health-open')).toBeNull();
    expect(screen.getByTestId('note-ph_1')).toBeTruthy();
  });
});
