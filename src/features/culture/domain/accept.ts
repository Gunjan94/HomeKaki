import type { ShoppingRequest } from '@/core/contracts/shopping';
import type { TaskDraft } from '@/core/contracts/tasks';

import { endOf } from './calendar';
import { dateRange } from './dates';
import { itemDueDate, itemTitle } from './packs';
import type { FestivalOccurrence, ResolvedItem, Translate } from './types';

export interface AcceptRecord {
  readonly ids: readonly string[];
  readonly at?: string;
}

export type Accepted = Readonly<Record<string, AcceptRecord>>;

export interface AcceptContext {
  readonly today: string;
  readonly memberId: string;
  readonly lang: string;
  readonly t: Translate;
  readonly accepted: Accepted;
}

export interface PlannedTask {
  readonly key: string;
  readonly draft: TaskDraft;
}

export interface PlannedShopping {
  readonly key: string;
  readonly request: ShoppingRequest;
}

export interface Plan {
  readonly tasks: PlannedTask[];
  readonly shopping: PlannedShopping[];
}

export const STANDING = 'standing';

export function acceptKey(itemId: string, occurrenceId: string): string {
  return `${itemId}@${occurrenceId}`;
}

const latest = (a: string, b: string) => (a > b ? a : b);

function taskDraft(item: ResolvedItem, ctx: AcceptContext, repeat: TaskDraft['repeat']): TaskDraft {
  const title = itemTitle(item, ctx.t);
  return {
    title: title.text,
    lang: title.lang ?? ctx.lang,
    icon: item.icon,
    repeat,
    ...(item.time ? { time: item.time } : {}),
    ...(item.stepKeys ? { steps: item.stepKeys.map((k) => ctx.t(k)) } : {}),
    templateId: `culture:${item.id}`,
    createdBy: ctx.memberId,
    source: 'culture',
  };
}

/** What accepting a festival's prep checklist would create. Disabled and already-accepted items are skipped. */
export function planFestival(occ: FestivalOccurrence, items: readonly ResolvedItem[], ctx: AcceptContext): Plan {
  const plan: Plan = { tasks: [], shopping: [] };
  if (endOf(occ) < ctx.today) return plan;
  for (const item of items) {
    const key = acceptKey(item.id, occ.id);
    if (!item.enabled || !item.festivals.includes(occ.festivalId) || ctx.accepted[key]) continue;
    if (item.kind === 'task') {
      const days = item.during
        ? dateRange(latest(ctx.today, occ.date), endOf(occ))
        : [latest(ctx.today, itemDueDate(item, occ))];
      for (const dateKey of days) plan.tasks.push({ key, draft: taskDraft(item, ctx, { kind: 'once', dateKey }) });
    } else if (item.kind === 'shopping' && item.shopping) {
      const title = itemTitle(item, ctx.t);
      plan.shopping.push({
        key,
        request: {
          name: title.text,
          lang: title.lang ?? ctx.lang,
          ...(item.shopping.quantityKey ? { quantity: ctx.t(item.shopping.quantityKey) } : {}),
          category: item.shopping.category,
          requestedBy: ctx.memberId,
          source: 'culture',
        },
      });
    }
  }
  return plan;
}

/** A repeating household task (e.g. weekly prayer-room care), or null if it doesn't apply. */
export function planStanding(item: ResolvedItem, ctx: AcceptContext): PlannedTask | null {
  const key = acceptKey(item.id, STANDING);
  if (!item.repeat || !item.enabled || item.kind !== 'task' || ctx.accepted[key]) return null;
  return { key, draft: taskDraft(item, ctx, item.repeat) };
}
