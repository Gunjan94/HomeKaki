import { z } from 'zod';

import { toDateKey } from '@/core/data/clock';
import type { Role } from '@/core/session/types';
import type { TodayItem } from '@/core/today/types';
import { atTime, isInQuietHours, quietHoursEnd, type QuietHours } from './quiet-hours';

export interface NotificationPrefs {
  readonly enabled: boolean;
  readonly dailyDigest: boolean;
  readonly digestTime: string;
  readonly taskReminders: boolean;
  readonly reminderLeadMin: number;
  readonly familyAlerts: boolean;
}

export const DEFAULT_PREFS: NotificationPrefs = {
  enabled: true,
  dailyDigest: true,
  digestTime: '07:00',
  taskReminders: true,
  reminderLeadMin: 10,
  familyAlerts: true,
};

export const DIGEST_TIMES = ['06:30', '07:00', '07:30', '08:00'] as const;
export const REMINDER_LEADS = [5, 10, 15, 30] as const;

const prefsPatchSchema = z
  .object({
    enabled: z.boolean(),
    dailyDigest: z.boolean(),
    digestTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    taskReminders: z.boolean(),
    reminderLeadMin: z.number().int().min(0).max(120),
    familyAlerts: z.boolean(),
  })
  .partial()
  .strict();

export function validatePrefsPatch(patch: unknown): Partial<NotificationPrefs> | null {
  const r = prefsPatchSchema.safeParse(patch);
  return r.success ? r.data : null;
}

export function prefsFor(byMember: Readonly<Record<string, NotificationPrefs>>, memberId: string | undefined): NotificationPrefs {
  return { ...DEFAULT_PREFS, ...(memberId ? byMember[memberId] : undefined) };
}

export interface PlannedNotification {
  readonly id: string;
  readonly at: Date;
  readonly title: string;
  readonly body: string;
  readonly silent?: boolean;
  readonly data?: Readonly<Record<string, string>>;
}

export interface PlanCopy {
  digestTitle: (count: number) => string;
  digestBody: (titles: readonly string[], more: number) => string;
  reminderTitle: (item: TodayItem) => string;
  reminderBody: (leadMin: number) => string;
}

export interface PlanInput {
  readonly items: readonly TodayItem[];
  readonly now: Date;
  readonly quietHours?: QuietHours;
  readonly prefs: NotificationPrefs;
  readonly role: Role;
  readonly isOff: (dateKey: string) => boolean;
  readonly copy: PlanCopy;
}

export const PLAN_ID_PREFIX = 'hk-plan-';
const DIGEST_TITLES = 3;
const MAX_PLANNED = 60; // iOS keeps at most 64 pending local notifications per app

/** Today's local notifications for the helper: a morning digest plus a reminder before each timed task. */
export function planHelperNotifications({ items, now, quietHours, prefs, role, isOff, copy }: PlanInput): PlannedNotification[] {
  const dateKey = toDateKey(now);
  if (role !== 'helper' || !prefs.enabled || isOff(dateKey)) return [];
  const open = items.filter((i) => i.status === 'todo');
  const plan: PlannedNotification[] = [];

  const digestAt = prefs.dailyDigest && open.length > 0 ? atTime(now, prefs.digestTime) : null;
  if (digestAt) {
    const at = quietHoursEnd(digestAt, quietHours);
    if (at > now && toDateKey(at) === dateKey) {
      const titles = open.slice(0, DIGEST_TITLES).map((i) => i.title);
      plan.push({
        id: `${PLAN_ID_PREFIX}digest-${dateKey}`,
        at,
        title: copy.digestTitle(open.length),
        body: copy.digestBody(titles, open.length - titles.length),
        data: { href: '/' },
      });
    }
  }

  if (prefs.taskReminders) {
    for (const item of open) {
      const due = item.time ? atTime(now, item.time) : null;
      if (!due) continue;
      const at = new Date(due.getTime() - prefs.reminderLeadMin * 60_000);
      if (at <= now || toDateKey(at) !== dateKey || isInQuietHours(at, quietHours)) continue;
      plan.push({
        id: `${PLAN_ID_PREFIX}rem-${item.id}`,
        at,
        title: copy.reminderTitle(item),
        body: copy.reminderBody(prefs.reminderLeadMin),
        ...(item.href ? { data: { href: item.href } } : {}),
      });
    }
  }

  return plan.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MAX_PLANNED);
}
