import en from '../locales/en.json';
import id from '../locales/id.json';
import zh from '../locales/zh-Hans.json';
import { FESTIVAL_PACK } from '../data/festivals';
import { ALL_ITEMS } from '../data/packs';
import { PACK_IDS } from '../domain/types';

function keys(obj: object, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object' ? keys(v as object, `${prefix}${k}.`) : [`${prefix}${k}`]);
}

function get(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], obj);
}

describe('culture locales', () => {
  it('have the same keys in en, zh-Hans and id', () => {
    const base = keys(en).sort();
    expect(keys(zh).sort()).toEqual(base);
    expect(keys(id).sort()).toEqual(base);
  });

  it('translate every template, festival and pack', () => {
    const needed = [
      ...ALL_ITEMS.flatMap((i) => [i.titleKey, ...(i.stepKeys ?? []), ...(i.shopping?.quantityKey ? [i.shopping.quantityKey] : [])]),
      ...Object.keys(FESTIVAL_PACK).flatMap((f) => [`festivals.${f}.name`, `festivals.${f}.about`]),
      ...PACK_IDS.flatMap((p) => [`packs.${p}.name`, `packs.${p}.description`]),
    ];
    for (const k of needed) for (const bundle of [en, zh, id]) expect(typeof get(bundle, k)).toBe('string');
  });
});
