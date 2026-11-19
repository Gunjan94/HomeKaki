import type { AlertCopy } from '../domain/alert-bundle';
import type { PlanCopy } from '../domain/notification-plan';

type Translate = (key: string, options: Record<string, unknown>) => string;

export function makePlanCopy(t: Translate): PlanCopy {
  return {
    digestTitle: (count) => t('notifications.digest.title', { count }),
    digestBody: (titles, more) => (more > 0 ? t('notifications.digest.bodyMore', { items: titles.join(', '), more }) : titles.join(', ')),
    reminderTitle: (item) => `${item.icon} ${item.time ?? ''} ${item.title}`.trim(),
    reminderBody: (count) => t('notifications.reminder.body', { count }),
  };
}

export function makeAlertCopy(t: Translate): AlertCopy {
  return { bundleTitle: (count) => t('notifications.alerts.bundleTitle', { count }) };
}
