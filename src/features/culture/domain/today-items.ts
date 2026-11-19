import type { TodayItem } from '@/core/today/types';

import { FESTIVAL_ICON } from '../data/festivals';
import { ALL_ITEMS } from '../data/packs';
import type { Accepted } from './accept';
import { acceptKey } from './accept';
import { endOf, festivalsBetween, nextFestival } from './calendar';
import { addDays, daysBetween } from './dates';
import { MAX_DAYS_BEFORE, itemDueDate, itemTitle, resolveItems, type Overrides } from './packs';
import type { FestivalOccurrence, PackId, ResolvedItem, Translate } from './types';

export interface TodayInput {
  readonly today: string;
  readonly packs: readonly PackId[];
  readonly overrides: Overrides;
  readonly accepted: Accepted;
  readonly t: Translate;
}

const UPCOMING_DAYS = 7;

export const festivalHref = (occ: FestivalOccurrence) => `/culture/festival/${occ.id}`;
export const festivalName = (occ: FestivalOccurrence, t: Translate) => t(`festivals.${occ.festivalId}.name`);

export function whenLabel(days: number, t: Translate): string {
  if (days <= 0) return t('today.dayOf');
  if (days === 1) return t('today.tomorrow');
  return t('today.inDays', { days });
}

function appliesToday(item: ResolvedItem, occ: FestivalOccurrence, today: string): boolean {
  if (!item.festivals.includes(occ.festivalId)) return false;
  if (item.during) return occ.date <= today && today <= endOf(occ);
  return itemDueDate(item, occ) === today;
}

/** Culture reminders for Today: festival-day guidance, prep due today, and what's coming up. Never completable here. */
export function buildTodayItems({ today, packs, overrides, accepted, t }: TodayInput): TodayItem[] {
  if (packs.length === 0) return [];
  const items = resolveItems(ALL_ITEMS.filter((i) => packs.includes(i.pack)), overrides).filter((i) => i.enabled);
  const window = festivalsBetween(today, addDays(today, MAX_DAYS_BEFORE), { packs });
  const out: TodayItem[] = [];

  for (const occ of window) {
    const name = festivalName(occ, t);
    if (occ.date === today) {
      out.push({
        id: `culture-today-${occ.id}`, source: 'culture', icon: FESTIVAL_ICON[occ.festivalId],
        title: t('today.isToday', { name }), status: 'todo', href: festivalHref(occ),
      });
    }
    for (const item of items) {
      if (item.kind === 'rule' || !appliesToday(item, occ, today)) continue;
      const title = itemTitle(item, t);
      const base = { source: 'culture' as const, icon: item.icon, title: title.text, status: 'todo' as const, href: festivalHref(occ) };
      const titleLang = title.lang ? { titleLang: title.lang } : {};
      if (item.kind === 'info') {
        out.push({ ...base, ...titleLang, id: `culture-${item.id}-${occ.id}`, subtitle: name });
      } else if (!accepted[acceptKey(item.id, occ.id)]) {
        const when = whenLabel(daysBetween(today, occ.date), t);
        out.push({ ...base, ...titleLang, id: `culture-prep-${item.id}-${occ.id}`, subtitle: t('today.prepFor', { name, when }) });
      }
    }
  }

  const soon = window.filter((f) => f.date > today && f.date <= addDays(today, UPCOMING_DAYS));
  const next = soon.length ? soon : [nextFestival(addDays(today, 1), { packs })].filter((f) => !!f);
  for (const occ of next) {
    out.push({
      id: `culture-upcoming-${occ.id}`, source: 'culture', icon: FESTIVAL_ICON[occ.festivalId],
      title: t('today.upcoming', { name: festivalName(occ, t), when: whenLabel(daysBetween(today, occ.date), t) }),
      status: 'todo', href: festivalHref(occ),
    });
  }
  return out;
}
