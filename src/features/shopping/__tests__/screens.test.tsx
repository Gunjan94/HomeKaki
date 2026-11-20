import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';

import { useAlerts } from '@/core/alerts/store';
import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { setTranslationProvider } from '@/core/translate/service';
import { ItemRow } from '../components/ItemRow';
import { MoneyScreen } from '../screens/MoneyScreen';
import { ItemScreen } from '../screens/ItemScreen';
import { PantryScreen } from '../screens/PantryScreen';
import { ShoppingScreen } from '../screens/ShoppingScreen';
import { StoreModeScreen } from '../screens/StoreModeScreen';
import { useShopping } from '../store';
import { useWallet } from '../wallet-store';
import { walletBalance } from '../domain/petty-cash';
import { formatMoney } from '@/core/ui';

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
const pressAlertButton = (style: AlertButton['style']) => {
  const buttons = (Alert.alert as jest.Mock).mock.calls.at(-1)?.[2] as AlertButton[];
  buttons.find((b) => b.style === style)?.onPress?.();
};

beforeAll(() => initI18n('en'));
beforeEach(() => {
  setClock(() => new Date('2026-11-19T10:00:00+08:00'));
  resetAllStores();
  mockParams = {};
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  setTranslationProvider({ name: 'fake', translate: async (text, _from, to) => `[${to}] ${text}` });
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
    await fireEvent.press(screen.getByTestId('shop-filter'));
    await fireEvent.press(screen.getByTestId('shop-pick-online'));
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
    await fireEvent.press(screen.getByTestId('item-more'));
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

  it('explains which field is wrong (#10)', async () => {
    viewAs(DEMO_IDS.helper);
    await render(<ItemScreen />);
    await fireEvent.changeText(screen.getByTestId('item-name'), 'Rice');
    await fireEvent.changeText(screen.getByTestId('item-qty'), 'x'.repeat(21));
    await fireEvent.press(screen.getByTestId('save-item'));
    expect(screen.getByText('Quantity is too long')).toBeTruthy();
    expect(screen.queryByText('Please enter a name')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('item-qty'), '1');
    await fireEvent.press(screen.getByTestId('item-more'));
    await fireEvent.changeText(screen.getByTestId('item-brand'), 'x'.repeat(201));
    await fireEvent.press(screen.getByTestId('save-item'));
    expect(screen.getByText('That note is too long')).toBeTruthy();
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it('confirms before removing an item (#8)', async () => {
    viewAs(DEMO_IDS.owner);
    mockParams = { id: 'si_eggs' };
    await render(<ItemScreen />);
    await fireEvent.press(screen.getByTestId('delete-item'));
    expect(Alert.alert).toHaveBeenCalled();
    pressAlertButton('cancel');
    expect(useShopping.getState().items.some((i) => i.id === 'si_eggs')).toBe(true);
    await fireEvent.press(screen.getByTestId('delete-item'));
    pressAlertButton('destructive');
    expect(useShopping.getState().items.some((i) => i.id === 'si_eggs')).toBe(false);
    expect(mockRouter.back).toHaveBeenCalled();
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
    expect(screen.getAllByText("Waiting for the family's answer").length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByTestId('check-si_eggs'));
    await fireEvent.press(screen.getByTestId('finish-trip'));
    const tripId = useShopping.getState().trips[0].id;
    expect(screen.getByText('Linked to this trip')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('spend-amount'), '23.40');
    await fireEvent.press(screen.getByTestId('save-spend'));
    expect(useWallet.getState().spends.at(-1)).toMatchObject({ amountCents: 2340, tripId, status: 'pending' });
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('only offers to finish a trip for items bought at the chosen shop (#5)', async () => {
    viewAs(DEMO_IDS.helper);
    useShopping.setState({ items: useShopping.getState().items.map((i) => ({ ...i, checked: i.id === 'si_eggs' })) });
    await render(<StoreModeScreen />);
    expect(screen.getByTestId('finish-trip')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('store-shop'));
    await fireEvent.press(screen.getByTestId('shop-pick-wetMarket'));
    expect(screen.queryByTestId('finish-trip')).toBeNull();
  });

  it('shows the family answer in the reader language (#7)', async () => {
    viewAs(DEMO_IDS.helper);
    const item = { ...useShopping.getState().items.find((i) => i.id === 'si_chicken')! };
    const answered = { ...item, substitution: { ...item.substitution!, answer: { text: 'Buy thighs', lang: 'en' } } };
    await render(<ItemRow item={answered} />);
    expect(await screen.findByText('[id] Buy thighs')).toBeTruthy();
    expect(screen.queryByText(/💬 Buy thighs/)).toBeNull();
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
    await fireEvent.press(screen.getByTestId('pantry-new'));
    await fireEvent.changeText(screen.getByTestId('pantry-name'), 'Kicap');
    await fireEvent.press(screen.getByTestId('pantry-add'));
    expect(useShopping.getState().pantry.some((p) => p.name.text === 'Kicap')).toBe(true);
    await fireEvent.press(screen.getByTestId('pantry-open-pi_salt'));
    await fireEvent.press(screen.getByTestId('pantry-remove-pi_salt'));
    pressAlertButton('cancel');
    expect(useShopping.getState().pantry.some((p) => p.id === 'pi_salt')).toBe(true);
    await fireEvent.press(screen.getByTestId('pantry-open-pi_salt'));
    await fireEvent.press(screen.getByTestId('pantry-remove-pi_salt'));
    pressAlertButton('destructive');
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
    await fireEvent.press(screen.getByTestId('open-spend'));
    await fireEvent.changeText(screen.getByTestId('spend-amount'), '12.345');
    await fireEvent.press(screen.getByTestId('save-spend'));
    expect(screen.getByText('Enter an amount like 12.50')).toBeTruthy();
  });

  it('owner tops up, gives requested cash and approves spends; summary updates', async () => {
    viewAs(DEMO_IDS.owner);
    await render(<MoneyScreen />);
    const before = walletBalance(useWallet.getState().topUps, useWallet.getState().spends);
    expect(within(screen.getByTestId('wallet-balance')).getByText(formatMoney(before))).toBeTruthy();
    await fireEvent.press(screen.getByTestId('open-topup'));
    await fireEvent.changeText(screen.getByTestId('topup-amount'), '100');
    await fireEvent.press(screen.getByTestId('save-topup'));
    expect(within(screen.getByTestId('wallet-balance')).getByText(formatMoney(before + 10000))).toBeTruthy();
    expect(screen.queryByTestId('topup-form')).toBeNull();
    await fireEvent.press(screen.getByTestId('fulfil-tu_demo_req'));
    await fireEvent.press(screen.getByTestId('approve-sp_demo_4'));
    await fireEvent.press(screen.getByTestId('reject-sp_demo_5'));
    expect(useWallet.getState().spends.find((s) => s.id === 'sp_demo_4')?.status).toBe('approved');
    expect(screen.getByText('Nothing waiting for approval.')).toBeTruthy();
    expect(screen.getByTestId('summary-month').props.children).toBe('November 2026');
    await fireEvent.press(screen.getByTestId('prev-month'));
    expect(screen.getByTestId('summary-month').props.children).toBe('October 2026');
    await fireEvent.press(screen.getByTestId('next-month'));
  });

  it('rejects a top-up request over the cap with an amount message (#11)', async () => {
    viewAs(DEMO_IDS.helper);
    await render(<MoneyScreen />);
    await fireEvent.press(screen.getByTestId('open-request'));
    await fireEvent.changeText(screen.getByTestId('request-amount'), '20000');
    await fireEvent.changeText(screen.getByTestId('request-reason'), 'Aircon');
    await fireEvent.press(screen.getByTestId('send-request'));
    expect(screen.getByText('Enter an amount like 12.50')).toBeTruthy();
    expect(screen.queryByText('Please say what it was for')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('request-amount'), '20');
    await fireEvent.changeText(screen.getByTestId('request-reason'), ' ');
    await fireEvent.press(screen.getByTestId('send-request'));
    expect(screen.getByText('Please say what it was for')).toBeTruthy();
  });

  it('shows local dates, translated notes and labelled month buttons (#6, #7, #9)', async () => {
    viewAs(DEMO_IDS.owner);
    const early = new Date(2026, 10, 19, 2, 30).toISOString();
    useWallet.setState({
      topUps: [],
      spends: [{ id: 'sp_early', amountCents: 500, note: { text: 'Roti', lang: 'id' }, status: 'pending', spentBy: DEMO_IDS.helper, at: early, tripId: 'trip_early' }],
    });
    useShopping.setState({ trips: [{ id: 'trip_early', at: early, by: DEMO_IDS.helper, itemNames: [{ text: 'Kuih lapis', lang: 'id' }] }] });
    await render(<MoneyScreen />);
    expect(screen.getAllByText(/2026-11-19/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/2026-11-18/)).toBeNull();
    expect(await screen.findByText(/\[en\] Kuih lapis/)).toBeTruthy();
    expect(await screen.findByText(/· \[en\] Roti$/)).toBeTruthy();
    expect(screen.getByLabelText('Previous month')).toBeTruthy();
    expect(screen.getByLabelText('Next month')).toBeTruthy();
  });

  it('viewer sees a read-only wallet', async () => {
    viewAs(DEMO_IDS.viewer);
    await render(<MoneyScreen />);
    expect(screen.getByText('You can see the wallet but not change it.')).toBeTruthy();
    expect(screen.queryByTestId('spend-form')).toBeNull();
  });
});
