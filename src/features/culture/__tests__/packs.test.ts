import { ALL_ITEMS, PACK_ITEMS } from '../data/packs';
import {
  applyItemEdit, effectivePacks, itemDueDate, itemTitle, itemsForFestival, resetItem, resolveItems,
  setItemEnabled, togglePack, validateItemEdit,
} from '../domain/packs';
import { findOccurrence } from '../domain/calendar';
import type { Translate } from '../domain/types';

const t: Translate = (key) => `t:${key}`;

describe('pack templates', () => {
  it('have unique ids and every festival item points at a festival', () => {
    const ids = ALL_ITEMS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const i of ALL_ITEMS) {
      if (i.kind === 'rule') expect(i.festivals).toEqual([]);
      if (i.kind !== 'rule' && !i.repeat) expect(i.festivals.length).toBeGreaterThan(0);
      if (i.kind === 'shopping') expect(i.shopping).toBeDefined();
    }
  });

  it('cover the required customs (I1–I4)', () => {
    const has = (pack: keyof typeof PACK_ITEMS, id: string) => PACK_ITEMS[pack].some((i) => i.id === id);
    for (const id of ['cn-spring-clean', 'cn-no-sweep', 'cn-reunion-dinner', 'cn-ang-pao', 'cn-mandarins', 'cn-visitors',
      'cn-chap-goh-mei', 'cn-qing-ming', 'cn-ghost-etiquette', 'cn-dumplings', 'cn-lanterns', 'cn-tangyuan', 'cn-vegetarian', 'cn-altar']) {
      expect(has('chinese', id)).toBe(true);
    }
    for (const id of ['mm-sahur', 'mm-iftar', 'mm-raya-clean', 'mm-open-house', 'mm-raya-haji', 'mm-halal-kitchen', 'mm-prayer-room']) {
      expect(has('malayMuslim', id)).toBe(true);
    }
    for (const id of ['ih-deepavali-clean', 'ih-kolam', 'ih-oil-lamps', 'ih-sweets', 'ih-pongal', 'ih-thaipusam', 'ih-navratri',
      'ih-vegetarian-days', 'ih-prayer-room', 'ih-no-beef']) {
      expect(has('indianHindu', id)).toBe(true);
    }
    for (const id of ['ch-good-friday', 'ch-easter-lunch', 'ch-tree', 'ch-christmas-eve']) expect(has('christian', id)).toBe(true);
  });
});

describe('enabled packs (I5)', () => {
  it('follow household cultures until the household chooses', () => {
    expect(effectivePacks(null, ['christian', 'chinese'])).toEqual(['chinese', 'christian']);
    expect(effectivePacks(['indianHindu'], ['chinese'])).toEqual(['indianHindu']);
  });

  it('toggles a pack on top of the effective list without mutating', () => {
    const cultures = ['chinese'] as const;
    expect(togglePack(null, cultures, 'malayMuslim', true)).toEqual(['chinese', 'malayMuslim']);
    expect(togglePack(null, cultures, 'chinese', false)).toEqual([]);
    const current = ['chinese', 'christian'] as const;
    const next = togglePack(current, cultures, 'christian', false);
    expect(next).toEqual(['chinese']);
    expect(current).toEqual(['chinese', 'christian']);
    expect(togglePack(['chinese'], cultures, 'chinese', true)).toEqual(['chinese']);
  });
});

describe('item overrides', () => {
  it('applies enabled / title / lead-time overrides', () => {
    const [spring] = resolveItems(PACK_ITEMS.chinese, {
      'cn-spring-clean': { enabled: false, daysBefore: 5, title: { text: 'Big clean', lang: 'en' } },
    });
    expect(spring).toMatchObject({ enabled: false, daysBefore: 5, customTitle: { text: 'Big clean', lang: 'en' }, edited: true });
    const plain = resolveItems(PACK_ITEMS.chinese, {}).find((i) => i.id === 'cn-ang-pao');
    expect(plain).toMatchObject({ enabled: true, daysBefore: 7, edited: false });
  });

  it('only marks an item edited when it really differs from the template', () => {
    const angPao = (o: Parameters<typeof resolveItems>[1][string]) =>
      resolveItems(PACK_ITEMS.chinese, { 'cn-ang-pao': o }).find((i) => i.id === 'cn-ang-pao')!;
    expect(angPao({ enabled: true }).edited).toBe(false);
    expect(angPao({ enabled: true, daysBefore: 7 }).edited).toBe(false);
    expect(angPao({}).edited).toBe(false);
    expect(angPao({ enabled: false }).edited).toBe(true);
    expect(angPao({ daysBefore: 3 }).edited).toBe(true);
    expect(angPao({ title: { text: 'New notes', lang: 'en' } }).edited).toBe(true);
  });

  it('resolves titles from the template or the custom text', () => {
    const [spring] = resolveItems(PACK_ITEMS.chinese, {});
    expect(itemTitle(spring, t)).toEqual({ text: 't:items.cn-spring-clean.title' });
    const [custom] = resolveItems(PACK_ITEMS.chinese, { 'cn-spring-clean': { title: { text: '大扫除', lang: 'zh-Hans' } } });
    expect(itemTitle(custom, t)).toEqual({ text: '大扫除', lang: 'zh-Hans' });
  });

  it('toggles and resets immutably', () => {
    const o1 = setItemEnabled({}, 'cn-altar', false);
    expect(o1).toEqual({ 'cn-altar': { enabled: false } });
    const o2 = applyItemEdit(o1, 'cn-altar', { daysBefore: 1 });
    expect(o2).toEqual({ 'cn-altar': { enabled: false, daysBefore: 1 } });
    expect(o1).toEqual({ 'cn-altar': { enabled: false } });
    expect(resetItem(o2, 'cn-altar')).toEqual({});
  });

  it('validates edits with zod', () => {
    expect(validateItemEdit({ title: '  Wash curtains ', daysBefore: '4' }, 'en')).toEqual({
      ok: true, edit: { title: { text: 'Wash curtains', lang: 'en' }, daysBefore: 4 },
    });
    expect(validateItemEdit({ title: '', daysBefore: '2' }, 'en')).toEqual({ ok: true, edit: { daysBefore: 2 } });
    expect(validateItemEdit({ title: 'x'.repeat(81), daysBefore: '2' }, 'en')).toEqual({ ok: false, errors: { title: 'tooLong' } });
    expect(validateItemEdit({ title: 'ok', daysBefore: '61' }, 'en')).toEqual({ ok: false, errors: { daysBefore: 'range' } });
    expect(validateItemEdit({ title: 'ok', daysBefore: 'abc' }, 'en')).toEqual({ ok: false, errors: { daysBefore: 'range' } });
    expect(validateItemEdit({ title: 'ok', daysBefore: '1.5' }, 'en')).toEqual({ ok: false, errors: { daysBefore: 'range' } });
  });

  it('picks the items for a festival from enabled packs only', () => {
    const items = itemsForFestival('cnyDay1', ['chinese'], {});
    expect(items.map((i) => i.id)).toEqual(['cn-goodies', 'cn-mandarins', 'cn-ang-pao', 'cn-no-sweep', 'cn-visitors']);
    expect(itemsForFestival('cnyDay1', ['christian'], {})).toEqual([]);
  });

  it('computes the due date from the lead time', () => {
    const eve = findOccurrence('cnyEve-2027-02-05')!;
    const [spring] = resolveItems(PACK_ITEMS.chinese, {});
    expect(itemDueDate(spring, eve)).toBe('2027-02-02');
  });
});
