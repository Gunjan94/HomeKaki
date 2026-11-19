import en from '../locales/en.json';
import id from '../locales/id.json';
import zh from '../locales/zh-Hans.json';

const keys = (o: object, prefix = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' && v ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`.replace(/_(one|other)$/, '')]));

describe('careElderly locales', () => {
  it('has the same keys in en, zh-Hans and id', () => {
    const base = [...new Set(keys(en))].sort();
    expect([...new Set(keys(zh))].sort()).toEqual(base);
    expect([...new Set(keys(id))].sort()).toEqual(base);
  });
  it('says HomeKaki does not give medical advice', () => {
    expect(en.disclaimer).toMatch(/does not give medical advice/);
  });
});
