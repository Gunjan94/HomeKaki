import { FESTIVALS, LUNAR_DAY_FESTIVALS } from '../data/festivals';
import type { FestivalOccurrence, PackId } from './types';

export interface FestivalFilter {
  readonly packs?: readonly PackId[];
  readonly includeLunarDays?: boolean;
}

function matches(f: FestivalOccurrence, { packs, includeLunarDays = true }: FestivalFilter): boolean {
  if (packs && !packs.includes(f.pack)) return false;
  return includeLunarDays || !LUNAR_DAY_FESTIVALS.includes(f.festivalId);
}

export function endOf(f: FestivalOccurrence): string {
  return f.endDate ?? f.date;
}

/** Occurrences overlapping [from, to] (inclusive), sorted by start date. */
export function festivalsBetween(
  from: string,
  to: string,
  filter: FestivalFilter = {},
  source: readonly FestivalOccurrence[] = FESTIVALS,
): FestivalOccurrence[] {
  return source.filter((f) => f.date <= to && endOf(f) >= from && matches(f, filter));
}

export function festivalsOn(day: string, packs?: readonly PackId[]): FestivalOccurrence[] {
  return festivalsBetween(day, day, { packs });
}

/** First occurrence starting on or after `from`. */
export function nextFestival(
  from: string,
  filter: FestivalFilter = {},
  source: readonly FestivalOccurrence[] = FESTIVALS,
): FestivalOccurrence | undefined {
  return source.find((f) => f.date >= from && matches(f, filter));
}

export function findOccurrence(id: string): FestivalOccurrence | undefined {
  return FESTIVALS.find((f) => f.id === id);
}

/** Calendar list: ongoing and upcoming festivals, with only the next lunar 1st and 15th (they repeat monthly). */
export function upcomingFestivals(today: string, packs: readonly PackId[], limit = 12): FestivalOccurrence[] {
  const lunar = LUNAR_DAY_FESTIVALS.map((id) => FESTIVALS.find((f) => f.festivalId === id && f.date >= today && packs.includes(f.pack)));
  const major = FESTIVALS.filter((f) => endOf(f) >= today && matches(f, { packs, includeLunarDays: false }));
  return [...major, ...lunar.filter((f): f is FestivalOccurrence => !!f)]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, limit);
}
