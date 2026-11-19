import en from '../locales/en.json';
import id from '../locales/id.json';
import zh from '../locales/zh-Hans.json';
import { DIRECTORY, NATIONALITIES } from '../domain/directory';
import { NEVER_COLLECTED, PRIVACY_TOPICS } from '../domain/privacy';

const keys = (o: object, prefix = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' && v ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`]));

describe('help locales', () => {
  it.each([['id', id], ['zh-Hans', zh]])('%s has every English key, non-empty', (_lang, bundle) => {
    expect(keys(bundle).sort()).toEqual(keys(en).sort());
    for (const k of keys(bundle)) {
      const value = k.split('.').reduce<unknown>((o, p) => (o as Record<string, unknown>)[p], bundle);
      expect(String(value).length).toBeGreaterThan(0);
    }
  });

  it('names every directory line, nationality, topic and never-collected item', () => {
    const all = new Set(keys(en));
    for (const l of DIRECTORY) {
      expect(all).toContain(`lines.${l.id}.name`);
      expect(all).toContain(`lines.${l.id}.desc`);
    }
    for (const n of NATIONALITIES) {
      expect(all).toContain(`nationality.${n}`);
      expect(all).toContain(`embassyName.${n}`);
    }
    for (const p of PRIVACY_TOPICS) expect(all).toContain(`privacy.topics.${p.id}`);
    for (const k of NEVER_COLLECTED) expect(all).toContain(`privacy.never.${k}`);
  });
});
