import { useAlerts } from '@/core/alerts/store';
import { addToShopping } from '@/core/contracts/shopping';
import { requestTopUp } from '@/core/contracts/petty-cash';
import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { monthKeyOf, walletBalance } from '../domain/petty-cash';
import { register } from '../register';
import { useShopping } from '../store';
import { useWallet } from '../wallet-store';

const { owner, coEmployer, family, helper, viewer } = DEMO_IDS;
const NOW = new Date('2026-11-19T10:00:00+08:00');
const S = () => useShopping.getState();
const W = () => useWallet.getState();

beforeEach(() => {
  setClock(() => NOW);
  resetAllStores();
});
afterAll(resetClock);

describe('shopping store', () => {
  it('seeds a demo list relative to now, consistent with demo members', () => {
    expect(S().items.length).toBeGreaterThanOrEqual(8);
    expect(S().items.every((i) => i.createdAt <= NOW.toISOString())).toBe(true);
    expect(S().pantry.find((p) => p.id === 'pi_rice')?.level).toBe('low');
    expect(S().items.some((i) => i.requestedBy === DEMO_IDS.coEmployer)).toBe(true);
  });

  it('adds and merges items; viewers cannot add', () => {
    const id = S().addItem({ name: { text: 'Garlic', lang: 'en' }, quantity: '2' }, helper)!;
    expect(S().items.find((i) => i.id === id)).toMatchObject({ category: 'vegetables', requestedBy: helper });
    expect(S().addItem({ name: { text: 'bawang putih', lang: 'id' }, quantity: '3' }, owner)).toBe(id);
    expect(S().items.find((i) => i.id === id)?.quantity).toBe('3');
    expect(S().addItem({ name: { text: 'Cake', lang: 'en' } }, viewer)).toBeNull();
    expect(S().addItem({ name: { text: '', lang: 'en' } }, owner)).toBeNull();
  });

  it('updates an item but keeps its checked state and substitution', () => {
    expect(S().updateItem('si_chicken', { name: { text: 'Chicken wings', lang: 'en' }, quantity: '2', unit: 'kg', diet: ['halal'] }, owner)).toBe(true);
    const c = S().items.find((i) => i.id === 'si_chicken')!;
    expect(c.quantity).toBe('2');
    expect(c.substitution).toBeDefined();
    expect(S().updateItem('si_chicken', { name: { text: 'x', lang: 'en' } }, viewer)).toBe(false);
    expect(S().updateItem('missing', { name: { text: 'x', lang: 'en' } }, owner)).toBe(false);
  });

  it('checks off (helper) and restocks the linked pantry item', () => {
    S().toggleChecked('si_rice', helper);
    expect(S().items.find((i) => i.id === 'si_rice')).toMatchObject({ checked: true, checkedBy: helper });
    expect(S().pantry.find((p) => p.id === 'pi_rice')?.level).toBe('full');
    S().toggleChecked('si_rice', helper);
    expect(S().items.find((i) => i.id === 'si_rice')).toMatchObject({ checked: false, checkedBy: undefined });
    S().toggleChecked('si_eggs', viewer);
    expect(S().items.find((i) => i.id === 'si_eggs')?.checked).toBe(false);
  });

  it('D4: asking for a substitute notifies family; family answers', () => {
    const before = useAlerts.getState().alerts.length;
    expect(S().askSubstitution('si_salmon', { text: 'Salmon habis. Ganti ikan lain?', lang: 'id' }, helper)).toBe(true);
    const alert = useAlerts.getState().alerts[0];
    expect(useAlerts.getState().alerts.length).toBe(before + 1);
    expect(alert).toMatchObject({ source: 'shopping', titleLang: 'id', href: '/shopping/item?id=si_salmon', fromMemberId: helper });
    expect(S().answerSubstitution('si_salmon', { text: 'Ok, buy sea bass', lang: 'en' }, helper)).toBe(false);
    expect(S().answerSubstitution('si_salmon', { text: 'Ok, buy sea bass', lang: 'en' }, owner)).toBe(true);
    expect(S().items.find((i) => i.id === 'si_salmon')?.substitution).toMatchObject({ answer: { text: 'Ok, buy sea bass' }, answeredBy: owner });
    expect(S().answerSubstitution('si_eggs', { text: 'x', lang: 'en' }, owner)).toBe(false);
    expect(S().askSubstitution('si_salmon', { text: '', lang: 'id' }, helper)).toBe(false);
  });

  it('finishing a trip records bought items and removes them from the list', () => {
    S().toggleChecked('si_eggs', helper);
    const tripId = S().finishTrip('shengSiong', helper)!;
    const trip = S().trips.find((t) => t.id === tripId)!;
    expect(trip.itemNames.map((n) => n.text)).toEqual(expect.arrayContaining(['Eggs', 'Fresh milk']));
    expect(S().items.some((i) => i.checked)).toBe(false);
    expect(S().finishTrip(undefined, helper)).toBeNull();
    expect(S().finishTrip(undefined, viewer)).toBeNull();
  });

  it('finishing a trip at one shop only takes items bought for that shop (#5)', () => {
    S().toggleChecked('si_eggs', helper);
    S().toggleChecked('si_kangkong', helper);
    const tripId = S().finishTrip('wetMarket', helper)!;
    const names = S().trips.find((t) => t.id === tripId)!.itemNames.map((n) => n.text);
    expect(names).toEqual(expect.arrayContaining(['Kangkong', 'Fresh milk']));
    expect(names).not.toContain('Eggs');
    expect(S().items.find((i) => i.id === 'si_eggs')?.checked).toBe(true);
    expect(S().items.some((i) => i.id === 'si_kangkong')).toBe(false);
    expect(S().finishTrip('giant', helper)).toBeNull();
  });

  it('removes and clears checked items (not viewers)', () => {
    S().removeItem('si_eggs', viewer);
    expect(S().items.some((i) => i.id === 'si_eggs')).toBe(true);
    S().removeItem('si_eggs', owner);
    expect(S().items.some((i) => i.id === 'si_eggs')).toBe(false);
    S().clearChecked(owner);
    expect(S().items.some((i) => i.checked)).toBe(false);
  });

  it('D5: setting low/out adds once to the list; full does not', () => {
    const before = S().items.length;
    const id = S().setStockLevel('pi_sugar', 'low', helper);
    expect(id).not.toBeNull();
    expect(S().items.find((i) => i.id === id)).toMatchObject({ source: 'pantry', pantryItemId: 'pi_sugar', category: 'dryGoods' });
    expect(S().setStockLevel('pi_sugar', 'out', helper)).toBeNull();
    expect(S().items.length).toBe(before + 1);
    expect(S().setStockLevel('pi_salt', 'full', helper)).toBeNull();
    expect(S().setStockLevel('pi_salt', 'low', viewer)).toBeNull();
    expect(S().pantry.find((p) => p.id === 'pi_salt')?.level).toBe('full');
  });

  it('adds and removes pantry items', () => {
    const id = S().addPantryItem({ name: { text: 'Kicap', lang: 'ms' }, category: 'dryGoods' }, owner)!;
    expect(S().pantry.find((p) => p.id === id)?.level).toBe('full');
    expect(S().addPantryItem({ name: { text: '', lang: 'ms' } }, owner)).toBeNull();
    expect(S().addPantryItem({ name: { text: 'x', lang: 'ms' } }, viewer)).toBeNull();
    S().removePantryItem(id, owner);
    expect(S().pantry.some((p) => p.id === id)).toBe(false);
  });
});

describe('wallet store (E1–E3)', () => {
  it('seeds this and last month with a pending top-up request', () => {
    const months = new Set(W().spends.map((s) => monthKeyOf(s.at)));
    expect(months.has('2026-11')).toBe(true);
    expect(months.has('2026-10')).toBe(true);
    expect(W().topUps.some((t) => t.status === 'requested')).toBe(true);
    expect(walletBalance(W().topUps, W().spends)).toBeGreaterThan(0);
  });

  it('only employers top up', () => {
    expect(W().topUp(5000, undefined, helper)).toBeNull();
    expect(W().topUp(5000, undefined, family)).toBeNull();
    expect(W().topUp(0, undefined, owner)).toBeNull();
    const before = walletBalance(W().topUps, W().spends);
    expect(W().topUp(5000, { text: 'Weekly', lang: 'en' }, coEmployer)).not.toBeNull();
    expect(walletBalance(W().topUps, W().spends)).toBe(before + 5000);
  });

  it('fulfils or declines requested top-ups', () => {
    expect(W().fulfilRequest('tu_demo_req', helper)).toBe(false);
    expect(W().fulfilRequest('tu_demo_req', owner)).toBe(true);
    expect(W().topUps.find((t) => t.id === 'tu_demo_req')?.status).toBe('completed');
    expect(W().fulfilRequest('tu_demo_req', owner)).toBe(false);
    const id = W().requestTopUp({ amountCents: 1000, reason: 'Taxi', lang: 'id', requestedBy: helper })!;
    expect(W().declineRequest(id, owner)).toBe(true);
    expect(W().declineRequest(id, owner)).toBe(false);
  });

  it('helper records a spend with receipt and trip link; family is notified', () => {
    const id = W().recordSpend({ amountCents: 1234, note: { text: 'Pasar', lang: 'id' }, receiptUri: 'file:///r.jpg', tripId: 'trip_demo_last' }, helper)!;
    expect(W().spends.find((s) => s.id === id)).toMatchObject({ status: 'pending', spentBy: helper, tripId: 'trip_demo_last' });
    expect(useAlerts.getState().alerts[0]).toMatchObject({ source: 'pettyCash', title: 'S$12.34 · Pasar' });
    expect(W().recordSpend({ amountCents: 100, note: { text: 'x', lang: 'en' } }, owner)).toBeNull();
    expect(W().recordSpend({ amountCents: -1, note: { text: 'x', lang: 'en' } }, helper)).toBeNull();
  });

  it('only employers approve or reject pending spends', () => {
    expect(W().reviewSpend('sp_demo_4', 'approved', helper)).toBe(false);
    expect(W().reviewSpend('sp_demo_4', 'approved', family)).toBe(false);
    expect(W().reviewSpend('sp_demo_4', 'approved', owner)).toBe(true);
    expect(W().reviewSpend('sp_demo_4', 'rejected', owner)).toBe(false);
    expect(W().reviewSpend('sp_demo_5', 'rejected', coEmployer)).toBe(true);
    expect(W().spends.find((s) => s.id === 'sp_demo_5')).toMatchObject({ status: 'rejected', reviewedBy: coEmployer });
  });
});

describe('register (contracts)', () => {
  beforeAll(register);

  it('addToShopping adds or merges and returns the id', () => {
    const id = addToShopping({ name: 'Paracetamol', lang: 'en', quantity: '1 box', source: 'careElderly' });
    expect(S().items.find((i) => i.id === id)).toMatchObject({ category: 'pharmacy', source: 'careElderly' });
    expect(addToShopping({ name: 'Eggs', lang: 'en', requestedBy: helper })).toBe('si_eggs');
    expect(addToShopping({ name: ' ', lang: 'en' })).toBeNull();
  });

  it('requestTopUp creates a pending request', () => {
    const id = requestTopUp({ amountCents: 3000, reason: 'Pasar', lang: 'id', requestedBy: helper });
    expect(W().topUps.find((t) => t.id === id)).toMatchObject({ status: 'requested', amountCents: 3000 });
    expect(requestTopUp({ amountCents: 0, reason: 'x', lang: 'id', requestedBy: helper })).toBeNull();
  });
});
