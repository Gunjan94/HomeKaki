import en from '../locales/en.json';
import id from '../locales/id.json';
import zh from '../locales/zh-Hans.json';
import { CATEGORIES, DIET_BADGES, SHOPS, UNITS } from '../domain/categories';

const keys = (o: object, p = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, `${p}${k}.`) : [`${p}${k}`]));

describe('shopping locales', () => {
  it.each([['zh-Hans', zh], ['id', id]])('%s has exactly the English keys', (_, bundle) => {
    expect(keys(bundle).sort()).toEqual(keys(en).sort());
  });

  it('labels every category, shop, diet badge and unit', () => {
    const all = new Set(keys(en));
    CATEGORIES.forEach((c) => expect(all.has(`categories.${c}`)).toBe(true));
    SHOPS.forEach((s) => expect(all.has(`shops.${s}`)).toBe(true));
    DIET_BADGES.forEach((d) => expect(all.has(`diet.${d}`)).toBe(true));
    UNITS.forEach((u) => expect(all.has(`units.${u}`)).toBe(true));
  });
});
