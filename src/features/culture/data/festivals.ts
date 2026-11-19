/*
 * I7 — Singapore festival dates for 2026–2027 (yearly data update).
 *
 * Chinese lunar dates are derived from the lunar month start table below. Month starts are the
 * new-moon days in UTC+8 (Meeus' algorithm; every new moon is ≥ 4 minutes from midnight), which is
 * how the Chinese calendar defines them. Qing Ming and Dongzhi are solar terms computed the same way.
 * Islamic dates depend on MUIS moon-sighting announcements; Indian dates on regional almanacs —
 * anything not yet gazetted is flagged 'approximate'. Uses relative imports only so the
 * database test can compare the SQL seed against this file.
 */
import { addDays } from '../domain/dates';
import type { Confidence, FestivalId, FestivalOccurrence, PackId } from '../domain/types';

export const FESTIVAL_PACK: Readonly<Record<FestivalId, PackId>> = {
  cnyEve: 'chinese', cnyDay1: 'chinese', cnyDay2: 'chinese', chapGohMei: 'chinese', qingMing: 'chinese',
  duanwu: 'chinese', hungryGhost: 'chinese', midAutumn: 'chinese', dongzhi: 'chinese',
  lunarFirst: 'chinese', lunarFifteenth: 'chinese',
  ramadan: 'malayMuslim', hariRayaPuasa: 'malayMuslim', hariRayaHaji: 'malayMuslim',
  deepavali: 'indianHindu', pongal: 'indianHindu', thaipusam: 'indianHindu', navratri: 'indianHindu',
  goodFriday: 'christian', easter: 'christian', christmas: 'christian',
};

export const FESTIVAL_ICON: Readonly<Record<FestivalId, string>> = {
  cnyEve: '🧧', cnyDay1: '🧧', cnyDay2: '🍊', chapGohMei: '🏮', qingMing: '🌸', duanwu: '🎋',
  hungryGhost: '👻', midAutumn: '🥮', dongzhi: '🍡', lunarFirst: '🌑', lunarFifteenth: '🌕',
  ramadan: '🌙', hariRayaPuasa: '🕌', hariRayaHaji: '🐑',
  deepavali: '🪔', pongal: '🍚', thaipusam: '🙏', navratri: '💃',
  goodFriday: '✝️', easter: '🐣', christmas: '🎄',
};

export const LUNAR_DAY_FESTIVALS: readonly FestivalId[] = ['lunarFirst', 'lunarFifteenth'];

export function festivalPack(id: FestivalId): PackId {
  return FESTIVAL_PACK[id];
}

/** First day of each Chinese lunar month (no leap months fall in this range). */
export const LUNAR_MONTH_STARTS: readonly { readonly date: string; readonly year: number; readonly month: number }[] = [
  { date: '2025-12-20', year: 2025, month: 11 },
  { date: '2026-01-19', year: 2025, month: 12 },
  { date: '2026-02-17', year: 2026, month: 1 },
  { date: '2026-03-19', year: 2026, month: 2 },
  { date: '2026-04-17', year: 2026, month: 3 },
  { date: '2026-05-17', year: 2026, month: 4 },
  { date: '2026-06-15', year: 2026, month: 5 },
  { date: '2026-07-14', year: 2026, month: 6 },
  { date: '2026-08-13', year: 2026, month: 7 },
  { date: '2026-09-11', year: 2026, month: 8 },
  { date: '2026-10-10', year: 2026, month: 9 },
  { date: '2026-11-09', year: 2026, month: 10 },
  { date: '2026-12-09', year: 2026, month: 11 },
  { date: '2027-01-08', year: 2026, month: 12 },
  { date: '2027-02-06', year: 2027, month: 1 },
  { date: '2027-03-08', year: 2027, month: 2 },
  { date: '2027-04-07', year: 2027, month: 3 },
  { date: '2027-05-06', year: 2027, month: 4 },
  { date: '2027-06-05', year: 2027, month: 5 },
  { date: '2027-07-04', year: 2027, month: 6 },
  { date: '2027-08-02', year: 2027, month: 7 },
  { date: '2027-09-01', year: 2027, month: 8 },
  { date: '2027-09-30', year: 2027, month: 9 },
  { date: '2027-10-29', year: 2027, month: 10 },
  { date: '2027-11-28', year: 2027, month: 11 },
  { date: '2027-12-28', year: 2027, month: 12 },
];

type Row = readonly [FestivalId, string, Confidence, string?];

const SOLAR_TERMS: readonly Row[] = [
  ['qingMing', '2026-04-05', 'confirmed'],
  ['dongzhi', '2026-12-22', 'confirmed'],
  ['qingMing', '2027-04-05', 'confirmed'],
  ['dongzhi', '2027-12-22', 'confirmed'],
];

const TABULATED: readonly Row[] = [
  ['pongal', '2026-01-14', 'approximate'],
  ['thaipusam', '2026-02-01', 'approximate'],
  ['ramadan', '2026-02-19', 'approximate', '2026-03-20'],
  ['hariRayaPuasa', '2026-03-21', 'confirmed'],
  ['goodFriday', '2026-04-03', 'confirmed'],
  ['easter', '2026-04-05', 'confirmed'],
  ['hariRayaHaji', '2026-05-27', 'confirmed'],
  ['navratri', '2026-10-11', 'approximate', '2026-10-19'],
  ['deepavali', '2026-11-08', 'confirmed'],
  ['christmas', '2026-12-25', 'confirmed'],
  ['pongal', '2027-01-15', 'approximate'],
  ['thaipusam', '2027-01-22', 'approximate'],
  ['ramadan', '2027-02-08', 'approximate', '2027-03-09'],
  ['hariRayaPuasa', '2027-03-10', 'approximate'],
  ['goodFriday', '2027-03-26', 'confirmed'],
  ['easter', '2027-03-28', 'confirmed'],
  ['hariRayaHaji', '2027-05-17', 'approximate'],
  ['navratri', '2027-10-01', 'approximate', '2027-10-09'],
  ['deepavali', '2027-10-28', 'approximate'],
  ['christmas', '2027-12-25', 'confirmed'],
];

function lunarRows(): Row[] {
  const rows: Row[] = [];
  LUNAR_MONTH_STARTS.forEach((m, i) => {
    const next = LUNAR_MONTH_STARTS[i + 1];
    rows.push(['lunarFirst', m.date, 'confirmed'], ['lunarFifteenth', addDays(m.date, 14), 'confirmed']);
    if (m.month === 1) {
      rows.push(
        ['cnyEve', addDays(m.date, -1), 'confirmed'],
        ['cnyDay1', m.date, 'confirmed'],
        ['cnyDay2', addDays(m.date, 1), 'confirmed'],
        ['chapGohMei', addDays(m.date, 14), 'confirmed'],
      );
    }
    if (m.month === 5) rows.push(['duanwu', addDays(m.date, 4), 'confirmed']);
    if (m.month === 7 && next) rows.push(['hungryGhost', m.date, 'confirmed', addDays(next.date, -1)]);
    if (m.month === 8) rows.push(['midAutumn', addDays(m.date, 14), 'confirmed']);
  });
  return rows;
}

const ORDER = Object.keys(FESTIVAL_PACK) as FestivalId[];

function build(rows: readonly Row[]): FestivalOccurrence[] {
  return rows
    .map(([festivalId, date, confidence, endDate]): FestivalOccurrence => ({
      id: `${festivalId}-${date}`,
      festivalId,
      pack: FESTIVAL_PACK[festivalId],
      date,
      ...(endDate ? { endDate } : {}),
      confidence,
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || ORDER.indexOf(a.festivalId) - ORDER.indexOf(b.festivalId));
}

/** Every known occurrence, sorted by date. */
export const FESTIVALS: readonly FestivalOccurrence[] = build([...lunarRows(), ...SOLAR_TERMS, ...TABULATED]);
