import {
  DIRECTORY, EMBASSIES, NATIONALITIES, embassyFor, linesIn, nationalityForLanguage, orderedEmbassies,
} from '../domain/directory';
import { normalizePhone } from '../domain/phone';

describe('help directory', () => {
  it('has the core Singapore emergency numbers', () => {
    const numbers = linesIn('emergency').map((l) => l.phone);
    expect(numbers).toEqual(expect.arrayContaining(['999', '995']));
  });

  it('includes the MOM helplines and the three helper NGOs', () => {
    expect(linesIn('government').map((l) => l.phone)).toEqual(expect.arrayContaining(['64385122', '18003395505']));
    expect(linesIn('ngo').map((l) => l.id)).toEqual(['cde', 'fast', 'home']);
  });

  it('has unique ids and dialable numbers with a source', () => {
    const ids = DIRECTORY.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of DIRECTORY) {
      expect(normalizePhone(l.phone)).toMatch(/^\+?\d{3,15}$/);
      expect(l.source).toMatch(/^https:\/\//);
    }
  });

  it('has one embassy per supported nationality', () => {
    expect(EMBASSIES.map((e) => e.nationality).sort()).toEqual([...NATIONALITIES].sort());
    expect(embassyFor('indonesia')?.phone).toBe('67377422');
    expect(embassyFor('philippines')?.phone).toBe('67373977');
  });

  it('guesses nationality from the helper language', () => {
    expect(nationalityForLanguage('id')).toBe('indonesia');
    expect(nationalityForLanguage('tl')).toBe('philippines');
    expect(nationalityForLanguage('my')).toBe('myanmar');
    expect(nationalityForLanguage('si')).toBe('sriLanka');
    expect(nationalityForLanguage('hi')).toBe('india');
    expect(nationalityForLanguage('km')).toBe('cambodia');
    expect(nationalityForLanguage('en')).toBeUndefined();
  });

  it('puts the preferred embassy first without dropping others', () => {
    const list = orderedEmbassies('myanmar');
    expect(list[0].nationality).toBe('myanmar');
    expect(list).toHaveLength(EMBASSIES.length);
    expect(orderedEmbassies(undefined)).toEqual(EMBASSIES);
  });
});
