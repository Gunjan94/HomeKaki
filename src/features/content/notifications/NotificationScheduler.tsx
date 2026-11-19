import { router } from 'expo-router';
import { useEffect } from 'react';

import { now } from '@/core/data/clock';

import { onNotificationOpened, replacePlanned } from './adapter';
import { useHelperPlan } from './use-helper-plan';

/** Headless: keeps today's digest + reminders scheduled on this phone and opens the tapped item. */
export function NotificationScheduler() {
  const plan = useHelperPlan();

  useEffect(() => {
    // Best effort: without permission or on a failing OS call the in-app Today list still works.
    replacePlanned(plan, now()).catch(() => undefined);
  }, [plan]);

  useEffect(() => onNotificationOpened((href) => router.push(href as never)), []);

  return null;
}
