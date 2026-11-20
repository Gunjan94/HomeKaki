import type { TodayItem } from '@/core/today/types';

export type CareKind = 'elderly' | 'child' | 'pet';
export type CareState = 'alert' | 'done' | 'next' | 'idle';

export interface CareSubject {
  readonly kind: CareKind;
  readonly id: string;
  readonly name: string;
}

export interface CareCard extends CareSubject {
  readonly href: string;
  readonly state: CareState;
  readonly done: number;
  readonly total: number;
  /** Count of overdue or flagged items (e.g. a missed dose). */
  readonly alerts: number;
  readonly next?: Pick<TodayItem, 'title' | 'time'>;
}

const SOURCE: Readonly<Record<CareKind, TodayItem['source']>> = { elderly: 'careElderly', child: 'careChild', pet: 'carePet' };
const ROUTE: Readonly<Record<CareKind, string>> = { elderly: 'care-elderly', child: 'care-child', pet: 'care-pet' };

/** Which subject a Today item belongs to: its detail route, or (shared routes such as `/care-pet/schedule`) its name in the text. */
function belongsTo(item: TodayItem, subject: CareSubject): boolean {
  if (item.source !== SOURCE[subject.kind]) return false;
  if (item.href?.startsWith(`/${ROUTE[subject.kind]}/${subject.id}`)) return true;
  return `${item.title} ${item.subtitle ?? ''}`.includes(subject.name);
}

const isOpen = (i: TodayItem) => i.status !== 'done' && i.status !== 'skipped';

/** One status card per person or pet in care, from today's items. `nowHHmm` decides what is overdue. */
export function careCards(subjects: readonly CareSubject[], items: readonly TodayItem[], nowHHmm: string): CareCard[] {
  return subjects.map((s) => {
    const mine = items.filter((i) => belongsTo(i, s));
    const done = mine.filter((i) => !isOpen(i)).length;
    const open = mine.filter(isOpen);
    const alerts = open.filter((i) => i.urgent || i.status === 'cantDo' || i.status === 'needHelp').length;
    const upcoming = [...open].sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'));
    const next = upcoming.find((i) => !i.time || i.time >= nowHHmm) ?? upcoming[0];
    const state: CareState = alerts > 0 ? 'alert' : mine.length === 0 ? 'idle' : open.length === 0 ? 'done' : 'next';
    return {
      ...s,
      href: `/${ROUTE[s.kind]}/${s.id}`,
      state,
      done,
      total: mine.length,
      alerts,
      next: next ? { title: next.title, time: next.time } : undefined,
    };
  });
}

/** Helper's day summary for the family: done / total, overdue and can't-do counts. */
export function dayProgress(items: readonly TodayItem[], nowHHmm: string) {
  const done = items.filter((i) => i.status === 'done').length;
  const late = items.filter((i) => i.status === 'todo' && !!i.time && i.time < nowHHmm).length;
  const cant = items.filter((i) => i.status === 'cantDo' || i.status === 'needHelp').length;
  const now = items.find((i) => i.status === 'todo' && (!i.time || i.time >= nowHHmm)) ?? items.find((i) => i.status === 'todo');
  return { done, total: items.length, late, cant, now };
}

export function hhmm(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
