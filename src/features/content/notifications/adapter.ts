import * as Notifications from 'expo-notifications';

import { PLAN_ID_PREFIX, type PlannedNotification } from '../domain/notification-plan';

/** Thin wrapper over expo-notifications (local notifications only — Expo Go has no push). */

export async function hasPermission(): Promise<boolean> {
  return (await Notifications.getPermissionsAsync()).granted;
}

export async function requestPermission(): Promise<boolean> {
  return (await Notifications.requestPermissionsAsync()).granted;
}

export function installForegroundHandler(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

const content = (n: PlannedNotification): Notifications.NotificationContentInput => ({
  title: n.title,
  body: n.body,
  sound: !n.silent,
  data: { ...n.data },
});

const dateTrigger = (at: Date): Notifications.DateTriggerInput => ({ type: Notifications.SchedulableTriggerInputTypes.DATE, date: at });

/** Show now (when due) or schedule for later; the same id replaces an earlier one. */
export async function deliver(n: PlannedNotification, now: Date): Promise<void> {
  if (!(await hasPermission())) return;
  await Notifications.cancelScheduledNotificationAsync(n.id);
  await Notifications.scheduleNotificationAsync({
    identifier: n.id,
    content: content(n),
    trigger: n.at.getTime() <= now.getTime() ? null : dateTrigger(n.at),
  });
}

/** Replace every planned (digest / reminder) notification with the still-upcoming part of `plan`. Alerts are left alone. */
export async function replacePlanned(plan: readonly PlannedNotification[], now: Date): Promise<void> {
  if (!(await hasPermission())) return;
  const existing = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    existing.filter((r) => r.identifier.startsWith(PLAN_ID_PREFIX)).map((r) => Notifications.cancelScheduledNotificationAsync(r.identifier)),
  );
  for (const n of plan.filter((p) => p.at.getTime() > now.getTime())) {
    await Notifications.scheduleNotificationAsync({ identifier: n.id, content: content(n), trigger: dateTrigger(n.at) });
  }
}

export function onNotificationOpened(fn: (href: string) => void): () => void {
  const sub = Notifications.addNotificationResponseReceivedListener((r) => {
    const href = r.notification.request.content.data?.href;
    if (typeof href === 'string') fn(href);
  });
  return () => sub.remove();
}
