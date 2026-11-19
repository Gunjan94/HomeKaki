import en from '../locales/en.json';
import id from '../locales/id.json';
import zh from '../locales/zh-Hans.json';
import { findTemplate, searchTemplates, TEMPLATE_CATEGORIES, TEMPLATES, templatesFor } from '../domain/templates';

const lookup = (bundle: object, key: string): unknown => key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], bundle);

describe('template library (B2)', () => {
  it('has at least 200 unique templates across every category', () => {
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(200);
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
    for (const c of TEMPLATE_CATEGORIES) expect(TEMPLATES.filter((t) => t.category === c).length).toBeGreaterThanOrEqual(20);
  });
  it('is translated in en, zh-Hans and id (names and steps)', () => {
    for (const bundle of [en, zh, id]) {
      for (const t of TEMPLATES) {
        expect(typeof lookup(bundle, t.nameKey)).toBe('string');
        for (const s of t.defaultSteps ?? []) expect(typeof lookup(bundle, s)).toBe('string');
      }
    }
    expect(lookup(zh, 'templates.sweepFloor')).not.toBe(lookup(en, 'templates.sweepFloor'));
  });
  it('marks care-area templates and hides them when the area is off', () => {
    expect(findTemplate('walkDog')?.careArea).toBe('pets');
    expect(findTemplate('morningMedicine')?.careArea).toBe('elderly');
    expect(findTemplate('schoolPickUp')?.careArea).toBe('children');
    expect(findTemplate('sweepFloor')?.careArea).toBeUndefined();
    const none = templatesFor({ elderly: false, children: false, pets: false });
    expect(none.some((t) => t.careArea)).toBe(false);
    expect(templatesFor({ elderly: true, children: false, pets: false }).some((t) => t.careArea === 'elderly')).toBe(true);
    expect(templatesFor(undefined, 'cleaning').every((t) => t.category === 'cleaning')).toBe(true);
    expect(findTemplate(undefined)).toBeUndefined();
  });
  it('searches by translated name', () => {
    const name = (t: { nameKey: string }) => String(lookup(en, t.nameKey));
    expect(searchTemplates(TEMPLATES, 'litter', name).map((t) => t.id)).toEqual(['cleanLitter']);
    expect(searchTemplates(TEMPLATES, '  ', name)).toHaveLength(TEMPLATES.length);
  });
  it('has default steps for the bathroom', () => {
    expect(findTemplate('cleanBathroom')?.defaultSteps).toEqual([
      'templateSteps.cleanBathroom_tiles', 'templateSteps.cleanBathroom_toilet', 'templateSteps.cleanBathroom_floor', 'templateSteps.cleanBathroom_mirror',
    ]);
  });
});

describe('locales', () => {
  const keys = (o: object, p = ''): string[] =>
    Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
  it('zh-Hans and id have exactly the English keys', () => {
    const want = keys(en).sort();
    expect(keys(zh).sort()).toEqual(want);
    expect(keys(id).sort()).toEqual(want);
  });
});
