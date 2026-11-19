import { notifyFamily } from '@/core/alerts/store';
import { now } from '@/core/data/clock';
import { newId } from '@/core/data/ids';
import { createPersistedStore } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import type { Shop } from './domain/categories';
import {
  addOrMerge, availableAt, buildItem, buildPantryItem, itemInputSchema, langTextSchema, needsRestock, pantryInputSchema,
  type ItemInput, type LangText, type PantryInput, type PantryItem, type ShoppingItem, type StockLevel,
} from './domain/items';
import { memberCan, memberIsFamily } from './member-can';

export interface ShoppingTrip {
  readonly id: string;
  readonly at: string;
  readonly shop?: Shop;
  readonly by: string;
  readonly itemNames: readonly LangText[];
}

export interface ShoppingData {
  readonly items: readonly ShoppingItem[];
  readonly pantry: readonly PantryItem[];
  readonly trips: readonly ShoppingTrip[];
}

export interface ShoppingActions {
  /** Add or merge an item; `by` undefined = system/contract request (e.g. medicine running low). */
  addItem: (input: ItemInput, by?: string) => string | null;
  updateItem: (id: string, input: ItemInput, by: string) => boolean;
  removeItem: (id: string, by: string) => void;
  toggleChecked: (id: string, by: string) => void;
  askSubstitution: (id: string, question: LangText, by: string) => boolean;
  answerSubstitution: (id: string, answer: LangText, by: string) => boolean;
  clearChecked: (by: string) => void;
  finishTrip: (shop: Shop | undefined, by: string) => string | null;
  addPantryItem: (input: PantryInput, by: string) => string | null;
  removePantryItem: (id: string, by: string) => void;
  /** D5 — returns the list item id when low/out auto-adds to the list. */
  setStockLevel: (id: string, level: StockLevel, by: string) => string | null;
}

const ago = (ms: number) => new Date(now().getTime() - ms).toISOString();
const H = 3_600_000;
const D = 24 * H;

function seed(): ShoppingData {
  const mk = (id: string, input: ItemInput, extra: Partial<ShoppingItem> = {}, ageMs = 2 * H): ShoppingItem => ({
    ...buildItem(input, id, ago(ageMs)),
    ...extra,
  });
  const en = (text: string) => ({ text, lang: 'en' });
  const items: ShoppingItem[] = [
    mk('si_kangkong', { name: en('Kangkong'), quantity: '2', unit: 'bunch', shop: 'wetMarket', diet: ['vegetarian'] }),
    mk('si_bokchoy', { name: { text: '小白菜', lang: 'zh-Hans' }, quantity: '500', unit: 'g', shop: 'wetMarket' }, { requestedBy: DEMO_IDS.coEmployer }),
    mk('si_salmon', { name: en('Salmon'), quantity: '300', unit: 'g', brandNote: 'Fillet, skin on', shop: 'fairprice' }),
    mk('si_eggs', { name: en('Eggs'), quantity: '1', unit: 'tray', brandNote: 'Seng Choon, 30 pcs', shop: 'shengSiong' }),
    mk('si_rice', { name: en('Rice'), quantity: '5', unit: 'kg', brandNote: 'Royal Umbrella jasmine', shop: 'fairprice', source: 'pantry', pantryItemId: 'pi_rice' }),
    mk('si_soy', { name: en('Light soy sauce'), quantity: '1', unit: 'bottle', shop: 'fairprice', diet: ['halal'] }),
    mk('si_milk', { name: en('Fresh milk'), quantity: '2', unit: 'bottle', brandNote: 'Meiji low fat 2L' }, { checked: true, checkedBy: DEMO_IDS.helper, checkedAt: ago(H) }),
    mk('si_diapers', { name: en('Diapers'), quantity: '1', unit: 'pack', brandNote: 'Size L', shop: 'online' }),
    mk('si_dogfood', { name: en('Dog food'), quantity: '1', unit: 'bag', brandNote: 'Same brand as before (salmon)', shop: 'online', source: 'carePet' }),
    mk('si_detergent', { name: { text: 'Deterjen', lang: 'id' }, quantity: '1', unit: 'bottle', shop: 'giant' }, { requestedBy: DEMO_IDS.helper }),
    mk('si_chicken', { name: en('Chicken wings'), quantity: '1', unit: 'kg', shop: 'shengSiong', diet: ['halal'] }, {
      substitution: {
        question: { text: 'Sayap ayam habis. Boleh beli paha ayam?', lang: 'id' },
        askedBy: DEMO_IDS.helper,
        askedAt: ago(0.5 * H),
      },
    }),
  ];
  const pi = (id: string, text: string, level: StockLevel, ageMs: number): PantryItem => ({
    ...buildPantryItem({ name: en(text), level }, id, ago(ageMs), DEMO_IDS.helper),
  });
  return {
    items,
    pantry: [
      pi('pi_rice', 'Rice', 'low', 6 * H),
      pi('pi_oil', 'Cooking oil', 'full', 3 * D),
      pi('pi_sugar', 'Sugar', 'full', 5 * D),
      pi('pi_salt', 'Salt', 'full', 9 * D),
      pi('pi_toilet', 'Toilet paper', 'full', 2 * D),
      pi('pi_dish', 'Dishwashing liquid', 'full', 4 * D),
      pi('pi_milo', 'Milo', 'full', 6 * D),
      pi('pi_garlic', 'Garlic', 'full', D),
    ],
    trips: [
      { id: 'trip_demo_last', at: ago(D + 3 * H), shop: 'wetMarket', by: DEMO_IDS.helper, itemNames: [en('Pomfret'), en('Spinach'), en('Tofu')] },
      { id: 'trip_demo_week', at: ago(5 * D), shop: 'fairprice', by: DEMO_IDS.helper, itemNames: [en('Bread'), en('Fresh milk'), en('Bananas')] },
    ],
  };
}

const at = () => now().toISOString();
const replace = (items: readonly ShoppingItem[], id: string, fn: (i: ShoppingItem) => ShoppingItem) =>
  items.map((i) => (i.id === id ? fn(i) : i));

export const useShopping = createPersistedStore<ShoppingData, ShoppingActions>('shopping', seed, (set, get) => {
  const addItem: ShoppingActions['addItem'] = (input, by) => {
    if (by !== undefined && !memberCan(by, 'shopping.edit')) return null;
    if (!itemInputSchema.safeParse(input).success) return null;
    const incoming = buildItem({ ...input, requestedBy: input.requestedBy ?? by }, newId('si'), at());
    const r = addOrMerge(get().items, incoming);
    set({ items: r.items });
    return r.id;
  };

  return {
    addItem,
    updateItem: (id, input, by) => {
      const current = get().items.find((i) => i.id === id);
      if (!current || !memberCan(by, 'shopping.edit') || !itemInputSchema.safeParse(input).success) return false;
      const rebuilt = buildItem({ ...input, source: current.source, pantryItemId: current.pantryItemId, requestedBy: current.requestedBy }, id, current.createdAt);
      set({ items: replace(get().items, id, () => ({ ...rebuilt, checked: current.checked, checkedBy: current.checkedBy, checkedAt: current.checkedAt, substitution: current.substitution })) });
      return true;
    },
    removeItem: (id, by) => {
      if (!memberCan(by, 'shopping.edit')) return;
      set({ items: get().items.filter((i) => i.id !== id) });
    },
    toggleChecked: (id, by) => {
      const item = get().items.find((i) => i.id === id);
      if (!item || !memberCan(by, 'shopping.checkOff')) return;
      const checked = !item.checked;
      set({
        items: replace(get().items, id, (i) => ({ ...i, checked, checkedBy: checked ? by : undefined, checkedAt: checked ? at() : undefined })),
        // Buying a pantry staple restocks it.
        pantry: checked && item.pantryItemId
          ? get().pantry.map((p) => (p.id === item.pantryItemId ? { ...p, level: 'full', updatedAt: at(), updatedBy: by } : p))
          : get().pantry,
      });
    },
    askSubstitution: (id, question, by) => {
      const item = get().items.find((i) => i.id === id);
      if (!item || !memberCan(by, 'shopping.checkOff') || !langTextSchema.safeParse(question).success) return false;
      set({ items: replace(get().items, id, (i) => ({ ...i, substitution: { question, askedBy: by, askedAt: at() } })) });
      notifyFamily({
        source: 'shopping', severity: 'warning', icon: '🔄', title: question.text, titleLang: question.lang,
        href: `/shopping/item?id=${id}`, fromMemberId: by,
      });
      return true;
    },
    answerSubstitution: (id, answer, by) => {
      const item = get().items.find((i) => i.id === id);
      if (!item?.substitution || !memberIsFamily(by) || !langTextSchema.safeParse(answer).success) return false;
      set({ items: replace(get().items, id, (i) => ({ ...i, substitution: { ...item.substitution!, answer, answeredBy: by, answeredAt: at() } })) });
      return true;
    },
    clearChecked: (by) => {
      if (!memberCan(by, 'shopping.edit')) return;
      set({ items: get().items.filter((i) => !i.checked) });
    },
    finishTrip: (shop, by) => {
      if (!memberCan(by, 'shopping.checkOff')) return null;
      const isBought = (i: ShoppingItem) => i.checked && availableAt(i, shop);
      const bought = get().items.filter(isBought);
      if (bought.length === 0) return null;
      const trip: ShoppingTrip = { id: newId('trip'), at: at(), shop, by, itemNames: bought.map((i) => i.name) };
      set({ trips: [trip, ...get().trips].slice(0, 50), items: get().items.filter((i) => !isBought(i)) });
      return trip.id;
    },
    addPantryItem: (input, by) => {
      if (!memberCan(by, 'shopping.edit')) return null;
      if (!pantryInputSchema.safeParse(input).success) return null;
      const p = buildPantryItem(input, newId('pi'), at(), by);
      set({ pantry: [...get().pantry, p] });
      return p.id;
    },
    removePantryItem: (id, by) => {
      if (!memberCan(by, 'shopping.edit')) return;
      set({ pantry: get().pantry.filter((p) => p.id !== id) });
    },
    setStockLevel: (id, level, by) => {
      const p = get().pantry.find((x) => x.id === id);
      if (!p || !memberCan(by, 'shopping.edit')) return null;
      const updated: PantryItem = { ...p, level, updatedAt: at(), updatedBy: by };
      set({ pantry: get().pantry.map((x) => (x.id === id ? updated : x)) });
      if (!needsRestock(updated, get().items)) return null;
      return addItem({ name: p.name, category: p.category, source: 'pantry', pantryItemId: p.id }, by);
    },
  };
});

export const selectTrip = (trips: readonly ShoppingTrip[], id: string | undefined) => trips.find((t) => t.id === id);
