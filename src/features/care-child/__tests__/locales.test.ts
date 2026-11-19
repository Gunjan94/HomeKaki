import en from '../locales/en.json';
import id from '../locales/id.json';
import zh from '../locales/zh-Hans.json';

function keys(o: object, prefix = ''): string[] {
  return Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' && v !== null ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`])).sort();
}

describe('careChild locales', () => {
  it.each([['zh-Hans', zh], ['id', id]])('%s has exactly the English keys', (_lang, bundle) => {
    expect(keys(bundle)).toEqual(keys(en));
  });
});
