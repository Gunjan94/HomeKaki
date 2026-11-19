import { CATEGORIES, isCategory } from '../domain/categories';
import { findGroceryEntry, GROCERY_DICTIONARY, normalizeName, searchGrocery, translateGroceryName } from '../domain/dictionary';

describe('grocery dictionary (D6)', () => {
  it('has at least 120 entries with en, zh-Hans and id names and valid categories', () => {
    expect(GROCERY_DICTIONARY.length).toBeGreaterThanOrEqual(120);
    for (const e of GROCERY_DICTIONARY) {
      expect(e.names.en).toBeTruthy();
      expect(e.names['zh-Hans']).toBeTruthy();
      expect(e.names.id).toBeTruthy();
      expect(isCategory(e.category)).toBe(true);
    }
  });

  it('has unique keys and covers every category except "other"', () => {
    const keys = GROCERY_DICTIONARY.map((e) => e.key);
    expect(new Set(keys).size).toBe(keys.length);
    const used = new Set(GROCERY_DICTIONARY.map((e) => e.category));
    for (const c of CATEGORIES.filter((x) => x !== 'other')) expect(used.has(c)).toBe(true);
  });

  it('translates English names into the reader language', () => {
    expect(translateGroceryName('Chye sim', 'zh-Hans')).toBe('菜心');
    expect(translateGroceryName('Eggs', 'id')).toBe('Telur');
    expect(translateGroceryName('Ikan bilis', 'zh-Hans')).toBe('江鱼仔');
    expect(translateGroceryName('Ginger', 'ms')).toBe('Halia');
  });

  it('translates from Chinese and Indonesian names too', () => {
    expect(translateGroceryName('菜心', 'en')).toBe('Chye sim');
    expect(translateGroceryName('Kangkung', 'zh-Hans')).toBe('空心菜');
    expect(translateGroceryName('Telur', 'en')).toBe('Eggs');
  });

  it('matches aliases, case, plurals and punctuation', () => {
    expect(translateGroceryName('  PAK CHOY ', 'id')).toBe('Sawi sendok');
    expect(translateGroceryName('carrots', 'zh-Hans')).toBe('胡萝卜');
    expect(translateGroceryName('ladies finger', 'id')).toBe('Okra');
    expect(translateGroceryName("Lady's finger", 'zh-Hans')).toBe('羊角豆');
    expect(normalizeName('Lady’s  Finger!')).toBe('ladys finger');
  });

  it('returns null for unknown names, blank names or languages without an entry', () => {
    expect(translateGroceryName('Dragon scales', 'zh-Hans')).toBeNull();
    expect(findGroceryEntry('   ')).toBeUndefined();
    expect(translateGroceryName('Rice', 'tl')).toBeNull();
    expect(translateGroceryName('Pork belly', 'ms')).toBeNull();
  });

  it('suggests entries for autocomplete, prefix matches first', () => {
    const hits = searchGrocery('chi', 'en');
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].names.en.toLowerCase().startsWith('chi')).toBe(true);
    expect(searchGrocery('c', 'en')).toEqual([]);
    expect(searchGrocery('telur', 'id').map((e) => e.key)).toContain('eggs');
    expect(searchGrocery('ma', 'en', 3)).toHaveLength(3);
  });
});
