import en from '../locales/en.json';
import hi from '../locales/hi.json';
import id from '../locales/id.json';
import km from '../locales/km.json';
import ms from '../locales/ms.json';
import my from '../locales/my.json';
import si from '../locales/si.json';
import ta from '../locales/ta.json';
import tl from '../locales/tl.json';
import zh from '../locales/zh-Hans.json';

const keys = (o: object, prefix = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' && v ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`.replace(/_(one|other)$/, '')]));
const vars = (s: string) => [...s.matchAll(/{{\s*(\w+)\s*}}/g)].map((m) => m[1]).sort();
const flat = (o: object, prefix = ''): [string, string][] =>
  Object.entries(o).flatMap(([k, v]): [string, string][] => (typeof v === 'object' && v ? flat(v, `${prefix}${k}.`) : [[`${prefix}${k}`, String(v)]]));

const OTHERS = { hi, id, km, ms, my, si, ta, tl, 'zh-Hans': zh };

describe('tasks locales', () => {
  const base = [...new Set(keys(en))].sort();
  const enValues = new Map(flat(en).map(([k, v]) => [k.replace(/_(one|other)$/, ''), v]));
  it.each(Object.entries(OTHERS))('%s has the same keys as en', (_, dict) => {
    expect([...new Set(keys(dict))].sort()).toEqual(base);
  });
  it.each(Object.entries(OTHERS))('%s keeps every interpolation variable', (_, dict) => {
    for (const [k, v] of flat(dict)) {
      expect([k, vars(v)]).toEqual([k, vars(enValues.get(k.replace(/_(one|other)$/, '')) ?? '')]);
    }
  });
});
