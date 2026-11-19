import { FESTIVALS, LUNAR_MONTH_STARTS, festivalPack } from '../data/festivals';
import { daysBetween, easterSunday } from '../domain/dates';
import { festivalsBetween, festivalsOn, findOccurrence, nextFestival, upcomingFestivals } from '../domain/calendar';

const on = (festivalId: string, year: number) =>
  FESTIVALS.find((f) => f.festivalId === festivalId && f.date.startsWith(String(year)));

describe('festival data (I7)', () => {
  it('has well-formed, unique, sorted occurrences', () => {
    const ids = FESTIVALS.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    const dates = FESTIVALS.map((f) => f.date);
    expect([...dates].sort()).toEqual(dates);
    for (const f of FESTIVALS) {
      if (f.endDate) expect(f.endDate >= f.date).toBe(true);
      expect(f.pack).toBe(festivalPack(f.festivalId));
    }
  });

  it('covers every festival for 2026 and 2027', () => {
    const kinds = [
      'cnyEve', 'cnyDay1', 'cnyDay2', 'chapGohMei', 'qingMing', 'duanwu', 'hungryGhost', 'midAutumn', 'dongzhi',
      'ramadan', 'hariRayaPuasa', 'hariRayaHaji', 'deepavali', 'pongal', 'thaipusam', 'navratri',
      'goodFriday', 'easter', 'christmas',
    ];
    for (const year of [2026, 2027]) for (const k of kinds) expect(on(k, year)).toBeDefined();
  });

  it('has lunar months of 29 or 30 days', () => {
    for (let i = 1; i < LUNAR_MONTH_STARTS.length; i++) {
      const len = daysBetween(LUNAR_MONTH_STARTS[i - 1].date, LUNAR_MONTH_STARTS[i].date);
      expect([29, 30]).toContain(len);
    }
  });

  it('places Chinese New Year correctly', () => {
    expect(on('cnyDay1', 2026)?.date).toBe('2026-02-17');
    expect(on('cnyEve', 2026)?.date).toBe('2026-02-16');
    expect(on('cnyDay2', 2026)?.date).toBe('2026-02-18');
    expect(on('chapGohMei', 2026)?.date).toBe('2026-03-03');
    expect(on('cnyDay1', 2027)?.date).toBe('2027-02-06');
    expect(on('cnyEve', 2027)?.date).toBe('2027-02-05');
    expect(on('chapGohMei', 2027)?.date).toBe('2027-02-20');
  });

  it('derives the other lunar festivals', () => {
    expect(on('duanwu', 2026)?.date).toBe('2026-06-19');
    expect(on('midAutumn', 2026)?.date).toBe('2026-09-25');
    expect(on('hungryGhost', 2026)).toMatchObject({ date: '2026-08-13', endDate: '2026-09-10' });
    expect(on('duanwu', 2027)?.date).toBe('2027-06-09');
    expect(on('midAutumn', 2027)?.date).toBe('2027-09-15');
    expect(on('hungryGhost', 2027)).toMatchObject({ date: '2027-08-02', endDate: '2027-08-31' });
  });

  it('uses solar terms for Qing Ming and Dongzhi', () => {
    expect(on('qingMing', 2026)?.date).toBe('2026-04-05');
    expect(on('dongzhi', 2026)?.date).toBe('2026-12-22');
    expect(on('dongzhi', 2027)?.date).toBe('2027-12-22');
  });

  it('matches Singapore 2026 gazetted holidays', () => {
    expect(on('hariRayaPuasa', 2026)).toMatchObject({ date: '2026-03-21', confidence: 'confirmed' });
    expect(on('hariRayaHaji', 2026)).toMatchObject({ date: '2026-05-27', confidence: 'confirmed' });
    expect(on('deepavali', 2026)).toMatchObject({ date: '2026-11-08', confidence: 'confirmed' });
    expect(on('goodFriday', 2026)?.date).toBe('2026-04-03');
  });

  it('flags moon-sighting dates as approximate', () => {
    expect(on('hariRayaPuasa', 2027)?.confidence).toBe('approximate');
    expect(on('ramadan', 2027)?.confidence).toBe('approximate');
    expect(on('deepavali', 2027)?.confidence).toBe('approximate');
  });

  it('ends Ramadan the day before Hari Raya Puasa', () => {
    for (const y of [2026, 2027]) {
      expect(daysBetween(on('ramadan', y)!.endDate!, on('hariRayaPuasa', y)!.date)).toBe(1);
    }
  });

  it('keeps Easter and Good Friday consistent with the computus', () => {
    for (const y of [2026, 2027]) {
      expect(on('easter', y)?.date).toBe(easterSunday(y));
      expect(daysBetween(on('goodFriday', y)!.date, on('easter', y)!.date)).toBe(2);
      expect(on('christmas', y)?.date).toBe(`${y}-12-25`);
    }
  });

  it('includes lunar 1st and 15th days', () => {
    const firsts = FESTIVALS.filter((f) => f.festivalId === 'lunarFirst').map((f) => f.date);
    const fifteenths = FESTIVALS.filter((f) => f.festivalId === 'lunarFifteenth').map((f) => f.date);
    expect(firsts).toContain('2026-12-09');
    expect(fifteenths).toContain('2026-11-23');
    expect(firsts.length).toBeGreaterThanOrEqual(24);
    expect(fifteenths.length).toBe(firsts.length);
  });
});

describe('calendar lookups', () => {
  it('finds festivals in a window, including multi-day periods that overlap it', () => {
    const list = festivalsBetween('2026-08-20', '2026-08-31');
    expect(list.map((f) => f.festivalId)).toEqual(['hungryGhost', 'lunarFifteenth']);
  });

  it('filters by pack', () => {
    const list = festivalsBetween('2026-11-01', '2026-12-31', { packs: ['indianHindu', 'christian'] });
    expect(list.map((f) => f.festivalId)).toEqual(['deepavali', 'christmas']);
  });

  it('can exclude lunar 1st/15th days', () => {
    const list = festivalsBetween('2026-11-19', '2026-12-31', { packs: ['chinese'], includeLunarDays: false });
    expect(list.map((f) => f.festivalId)).toEqual(['dongzhi']);
  });

  it('returns the next festival strictly after or on a day', () => {
    expect(nextFestival('2026-11-19', { packs: ['chinese'] })?.id).toBe('lunarFifteenth-2026-11-23');
    expect(nextFestival('2026-11-19', { packs: ['christian'] })?.id).toBe('christmas-2026-12-25');
    expect(nextFestival('2026-12-25', { packs: ['christian'] })?.date).toBe('2026-12-25');
    expect(nextFestival('2028-06-01')).toBeUndefined();
  });

  it('lists festivals on a day, including ongoing periods', () => {
    const ids = festivalsOn('2027-02-20', ['malayMuslim', 'chinese']).map((f) => f.festivalId);
    expect(ids).toEqual(expect.arrayContaining(['ramadan', 'chapGohMei', 'lunarFifteenth']));
  });

  it('finds an occurrence by id', () => {
    expect(findOccurrence('deepavali-2026-11-08')?.date).toBe('2026-11-08');
    expect(findOccurrence('nope')).toBeUndefined();
  });
});

describe('upcomingFestivals', () => {
  it('lists ongoing and upcoming festivals with only the next lunar days', () => {
    const list = upcomingFestivals('2026-11-19', ['chinese', 'christian'], 5);
    expect(list.map((f) => f.id)).toEqual([
      'lunarFifteenth-2026-11-23', 'lunarFirst-2026-12-09', 'dongzhi-2026-12-22', 'christmas-2026-12-25', 'cnyEve-2027-02-05',
    ]);
  });

  it('keeps a period that is still running', () => {
    expect(upcomingFestivals('2027-03-01', ['malayMuslim'], 1)[0].id).toBe('ramadan-2027-02-08');
  });

  it('is empty without packs', () => {
    expect(upcomingFestivals('2026-11-19', [])).toEqual([]);
  });
});
