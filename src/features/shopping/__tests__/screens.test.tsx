import { fireEvent, render, screen } from '@testing-library/react-native';

import { useAlerts } from '@/core/alerts/store';
import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { MoneyScreen } from '../screens/MoneyScreen';
import { ItemScreen } from '../screens/ItemScreen';
import { PantryScreen } from '../screens/PantryScreen';
import { ShoppingScreen } from '../screens/ShoppingScreen';
import { StoreModeScreen } from '../screens/StoreModeScreen';
import { useShopping } from '../store';
import { useWallet } from '../wallet-store';

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn() };
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  get router() {
    return mockRouter;
  },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => mockParams,
}));
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(async () => ({ canceled: false, assets: [{ uri: 'file:///receipt.jpg' }] })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: [] })),
}));

const viewAs = (id: string) => useSession.getState().switchMember(id);

beforeAll(() => initI18n('en'));
beforeEach(() => {
  setClock(() => new Date('2026-11-19T10:00:00+08:00'));
  resetAllStores();
  mockParams = {};
  jest.clearAllMocks();
});
afterAll(resetClock);

describe('ShoppingScreen (D1)', () => {
  it('groups items by category and checks one off with a big box', async () => {
    viewAs(DEMO_IDS.helper);
    await render(<ShoppingScreen />);
    expect(screen.getByTestId('group-vegetables')).toBeTruthy();
    expect(screen.getByTestId('group-pet')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('check-si_eggs'));
    expect(useShopping.getState().items.find((i) => i.id === 'si_eggs')?.checked).toBe(true);
    expect(screen.queryByTestId('questions-card')).toBeNull();
  });

  it('shows the curated name in the reader language (D6) and family questions', async () => {
    viewAs(DEMO_IDS.owner);
    await render(<ShoppingScreen />);
    expect(screen.getAllByText('Bok choy').length).toBeGreaterThan(0);
    expect(screen.getByTestId('questions-card')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('shop-online'));
    expect(screen.queryByTestId('group-vegetables')).toBeNull();
    expect(screen.getByTestId('group-baby')).toBeTruthy();
  });

  it('is read-only for viewers', async () => {
    viewAs(DEMO_IDS.viewer);
    await render(<ShoppingScreen />);
    expect(screen.queryByTestId('add-item')).toBeNull();
    expect(screen.queryByTestId('nav-store')).toBeNull();
    await fireEvent.press(screen.getByTestId('check-si_eggs'));
    expect(useShopping.getState().items.find((i) => i.id === 'si_eggs')?.checked).toBe(false);
  });
});

describe('ItemScreen (D2/D3/D7)', () => {
  it('adds an item from a dictionary suggestion with shop and diet badge', async () => {
    viewAs(DEMO_IDS.owner);
    await render(<ItemScreen />);
    await fireEvent.changeText(screen.getByTestId('item-name'), 'kail');
    await fireEvent.press(screen.getByTestId('suggest-kailan'));
    await fireEvent.changeText(screen.getByTestId('item-qty'), '2');
    await fireEvent.press(screen.getByTestId('item-shop-wetMarket'));
    await fireEvent.press(screen.getByTestId('diet-vegetarian'));
    await fireEvent.press(screen.getByTestId('save-item'));
    const added = useShopping.getState().items.find((i) => i.name.text === 'Kai lan');
    expect(added).toMatchObject({ quantity: '2', shop: 'wetMarket', diet: ['vegetarian'], category: 'vegetables' });
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('requires a name', async () => {
    viewAs(DEMO_IDS.helper);
    await render(<ItemScreen />);
    await fireEvent.press(screen.getByTestId('save-item'));
    expect(screen.getByText('Please enter a name')).toBeTruthy();
  });

  it('family answers a substitution question (D4)', async () => {
    viewAs(DEMO_IDS.owner);
    mockParams = { id: 'si_chicken' };
    await render(<ItemScreen />);
    await fireEvent.press(screen.getByTestId('answer-quickSimilar'));
    expect(useShopping.getState().items.find((i) => i.id === 'si_chicken')?.substitution?.answer?.text).toBe('Buy something similar');
  });

  it('shows not-found for a removed item', async () => {
    mockParams = { id: 'gone' };
    await render(<ItemScreen />);
    expect(screen.getByText('This item is no longer on the list.')).toBeTruthy();
  });
});

describe('StoreModeScreen (D4)', () => {
  it('asks family when an item is not available and finishes the trip into a spend', async () => {
    viewAs(DEMO_IDS.helper);
    initI18n('en');
    await render(<StoreModeScreen />);
    await fireEvent.press(screen.getByTestId('ask-si_salmon'));
    await fireEvent.press(screen.getByTestId('send-question-si_salmon'));
    expect(useShopping.getState().items.find((i) => i.id === 'si_salmon')?.substitution?.question.lang).toBe('id');
    expect(useAlerts.getState().alerts[0].source).toBe('shopping');
    await fireEvent.press(screen.getByTestId('check-si_eggs'));
    await fireEvent.press(screen.getByTestId('finish-trip'));
    expect(mockRouter.replace).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/shopping/money' }));
  });

  it('is unavailable to viewers', async () => {
    viewAs(DEMO_IDS.viewer);
    await render(<StoreModeScreen />);
    expect(screen.queryByTestId('store-mode')).toBeNull();
  });
});

describe('PantryScreen (D5)', () => {
  it('setting Low adds the item to the list', async () => {
    viewAs(DEMO_IDS.helper);
    await render(<PantryScreen />);
    await fireEvent.press(screen.getByTestId('level-pi_oil-low'));
    expect(useShopping.getState().items.some((i) => i.pantryItemId === 'pi_oil')).toBe(true);
    await fireEvent.changeText(screen.getByTestId('pantry-name'), 'Kicap');
    await fireEvent.press(screen.getByTestId('pantry-add'));
    expect(useShopping.getState().pantry.some((p) => p.name.text === 'Kicap')).toBe(true);
    await fireEvent.press(screen.getByTestId('pantry-remove-pi_salt'));
    expect(useShopping.getState().pantry.some((p) => p.id === 'pi_salt')).toBe(false);
  });
});

describe('MoneyScreen (E1–E3)', () => {
  it('helper records a spend linked to a trip with a receipt', async () => {
    viewAs(DEMO_IDS.helper);
    mockParams = { tripId: 'trip_demo_last' };
    await render(<MoneyScreen />);
    expect(screen.queryByTestId('topup-form')).toBeNull();
    expect(screen.queryByTestId('approve-sp_demo_4')).toBeNull();
    await fireEvent.press(screen.getByTestId('receipt-camera'));
    await screen.findByLabelText('Photo preview');
    await fireEvent.changeText(screen.getByTestId('spend-amount'), '12.40');
    await fireEvent.changeText(screen.getByTestId('spend-note'), 'Sayur');
    await fireEvent.press(screen.getByTestId('save-spend'));
    const s = useWallet.getState().spends.at(-1)!;
    expect(s).toMatchObject({ amountCents: 1240, tripId: 'trip_demo_last', receiptUri: 'file:///receipt.jpg', status: 'pending' });
  });

  it('rejects an invalid amount', async () => {
    viewAs(DEMO_IDS.helper);
    await render(<MoneyScreen />);
    await fireEvent.changeText(screen.getByTestId('spend-amount'), '12.345');
    await fireEvent.press(screen.getByTestId('save-spend'));
    expect(screen.getByText('Enter an amount like 12.50')).toBeTruthy();
  });

  it('owner tops up, gives requested cash and approves spends; summary updates', async () => {
    viewAs(DEMO_IDS.owner);
    await render(<MoneyScreen />);
    const before = screen.getByTestId('wallet-balance').props.children as string;
    await fireEvent.changeText(screen.getByTestId('topup-amount'), '100');
    await fireEvent.press(screen.getByTestId('save-topup'));
    expect(screen.getByTestId('wallet-balance').props.children).not.toBe(before);
    await fireEvent.press(screen.getByTestId('fulfil-tu_demo_req'));
    await fireEvent.press(screen.getByTestId('approve-sp_demo_4'));
    await fireEvent.press(screen.getByTestId('reject-sp_demo_5'));
    expect(useWallet.getState().spends.find((s) => s.id === 'sp_demo_4')?.status).toBe('approved');
    expect(screen.getByText('Nothing waiting for approval.')).toBeTruthy();
    expect(screen.getByTestId('summary-month').props.children).toBe('2026-11');
    await fireEvent.press(screen.getByTestId('prev-month'));
    expect(screen.getByTestId('summary-month').props.children).toBe('2026-10');
    await fireEvent.press(screen.getByTestId('next-month'));
  });

  it('viewer sees a read-only wallet', async () => {
    viewAs(DEMO_IDS.viewer);
    await render(<MoneyScreen />);
    expect(screen.getByText('You can see the wallet but not change it.')).toBeTruthy();
    expect(screen.queryByTestId('spend-form')).toBeNull();
  });
});
