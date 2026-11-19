import { addOrMerge, availableAt, awaitingAnswer, buildItem, buildPantryItem, groupByCategory, itemInputError, needsRestock, openCount, sameItemName, type ShoppingItem } from '../domain/items';
import { categoryRank, isCategory } from '../domain/categories';

const at = '2026-11-19T02:00:00.000Z';
const item = (id: string, name: string, extra: Partial<ShoppingItem> = {}): ShoppingItem => ({
  ...buildItem({ name: { text: name, lang: 'en' } }, id, at),
  ...extra,
});

describe('buildItem', () => {
  it('validates and fills defaults; category comes from the dictionary', () => {
    const i = buildItem({ name: { text: ' Kangkong ', lang: 'en' }, quantity: ' 2 ', brandNote: '  ', diet: ['halal', 'halal'] }, 'i1', at);
    expect(i).toMatchObject({ id: 'i1', name: { text: 'Kangkong' }, quantity: '2', brandNote: undefined, category: 'vegetables', diet: ['halal'], checked: false, source: 'manual' });
    expect(buildItem({ name: { text: 'Mystery', lang: 'en' } }, 'i2', at).category).toBe('other');
    expect(buildItem({ name: { text: 'Rice', lang: 'en' }, category: 'pet' }, 'i3', at).category).toBe('pet');
  });

  it('rejects empty names, unknown shops and bad units', () => {
    expect(() => buildItem({ name: { text: '  ', lang: 'en' } }, 'x', at)).toThrow();
    expect(() => buildItem({ name: { text: 'Rice', lang: 'en' }, shop: 'tesco' as never }, 'x', at)).toThrow();
    expect(() => buildItem({ name: { text: 'Rice', lang: 'en' }, unit: 'ton' as never }, 'x', at)).toThrow();
  });
});

describe('addOrMerge', () => {
  it('appends a new item without mutating the input', () => {
    const list = [item('a', 'Rice')];
    const r = addOrMerge(list, item('b', 'Eggs'));
    expect(r).toMatchObject({ id: 'b', merged: false });
    expect(r.items).toHaveLength(2);
    expect(list).toHaveLength(1);
  });

  it('merges into an open item with the same (or dictionary-equivalent) name', () => {
    const list = [item('a', 'Eggs', { quantity: '10', diet: ['halal'] })];
    const r = addOrMerge(list, { ...item('b', 'telur'), quantity: '30', shop: 'giant', diet: ['vegetarian'] });
    expect(r).toMatchObject({ id: 'a', merged: true });
    expect(r.items).toHaveLength(1);
    expect(r.items[0]).toMatchObject({ quantity: '30', shop: 'giant', diet: ['halal', 'vegetarian'] });
  });

  it('keeps existing details when the request has none, and ignores checked items', () => {
    const r1 = addOrMerge([item('a', 'Rice', { quantity: '5', unit: 'kg' })], item('b', 'rice'));
    expect(r1.items[0]).toMatchObject({ quantity: '5', unit: 'kg' });
    const r2 = addOrMerge([item('a', 'Rice', { checked: true })], item('b', 'Rice'));
    expect(r2).toMatchObject({ id: 'b', merged: false });
  });

  it('sameItemName handles unknown words exactly', () => {
    expect(sameItemName('Mystery box', 'mystery  BOX')).toBe(true);
    expect(sameItemName('Mystery box', 'Rice')).toBe(false);
  });
});

describe('grouping and counts', () => {
  const list = [
    item('1', 'Rice'), item('2', 'Kangkong', { checked: true }), item('3', 'Bok choy'),
    item('4', 'Diapers', { shop: 'online' }), item('5', 'Chicken', { shop: 'wetMarket' }),
  ];

  it('groups by category in aisle order with open items first', () => {
    const g = groupByCategory(list);
    expect(g.map((x) => x.category)).toEqual(['vegetables', 'meatFish', 'dryGoods', 'baby']);
    expect(g[0].items.map((i) => i.id)).toEqual(['3', '2']);
  });

  it('filters by shop but keeps items without a preferred shop', () => {
    const ids = groupByCategory(list, 'wetMarket').flatMap((g) => g.items.map((i) => i.id));
    expect(ids).toEqual(expect.arrayContaining(['1', '2', '3', '5']));
    expect(ids).not.toContain('4');
  });

  it('counts open items and items awaiting a substitution answer', () => {
    expect(openCount(list)).toBe(4);
    const q = { question: { text: '?', lang: 'id' }, askedBy: 'h', askedAt: at };
    const withQ = [item('a', 'Rice', { substitution: q }), item('b', 'Eggs', { substitution: { ...q, answer: { text: 'ok', lang: 'en' } } })];
    expect(awaitingAnswer(withQ).map((i) => i.id)).toEqual(['a']);
  });

  it('category helpers', () => {
    expect(isCategory('pet')).toBe(true);
    expect(isCategory('toys')).toBe(false);
    expect(categoryRank('vegetables')).toBeLessThan(categoryRank('other'));
  });
});

describe('pantry (D5)', () => {
  it('builds pantry items with defaults', () => {
    expect(buildPantryItem({ name: { text: 'Rice', lang: 'en' } }, 'p1', at)).toMatchObject({ level: 'full', category: 'dryGoods' });
    expect(() => buildPantryItem({ name: { text: '', lang: 'en' } }, 'p1', at)).toThrow();
  });

  it('needs restock when low/out and not already open on the list', () => {
    const p = buildPantryItem({ name: { text: 'Rice', lang: 'en' }, level: 'low' }, 'p1', at);
    expect(needsRestock(p, [])).toBe(true);
    expect(needsRestock({ ...p, level: 'out' }, [])).toBe(true);
    expect(needsRestock({ ...p, level: 'full' }, [])).toBe(false);
    expect(needsRestock(p, [item('a', 'rice')])).toBe(false);
    expect(needsRestock(p, [item('a', 'Rice', { checked: true })])).toBe(true);
    expect(needsRestock(p, [item('a', 'Beras', { pantryItemId: 'p1' })])).toBe(false);
  });
});

describe('itemInputError / availableAt', () => {
  const name = { text: 'Rice', lang: 'en' };
  it('names the field that needs fixing', () => {
    expect(itemInputError({ name })).toBeNull();
    expect(itemInputError({ name: { text: ' ', lang: 'en' } })).toBe('nameRequired');
    expect(itemInputError({ name: { text: 'x'.repeat(201), lang: 'en' } })).toBe('nameTooLong');
    expect(itemInputError({ name, quantity: 'x'.repeat(21) })).toBe('quantityTooLong');
    expect(itemInputError({ name, brandNote: 'x'.repeat(201) })).toBe('brandTooLong');
    expect(itemInputError({ name: { text: 'Rice', lang: 'x' } })).toBe('invalid');
  });
  it('matches items without a shop or for the chosen shop', () => {
    const anyShop = item('a', 'Milk');
    const eggs = item('b', 'Eggs', { shop: 'shengSiong' });
    expect(availableAt(eggs, undefined)).toBe(true);
    expect(availableAt(eggs, 'shengSiong')).toBe(true);
    expect(availableAt(eggs, 'wetMarket')).toBe(false);
    expect(availableAt(anyShop, 'wetMarket')).toBe(true);
  });
});
