import { registerAlertListener, type FamilyAlert } from '@/core/alerts/store';
import { now as clockNow } from '@/core/data/clock';
import { i18n } from '@/core/i18n';
import { selectCurrentMember, useSession } from '@/core/session/session-store';
import type { Member } from '@/core/session/types';
import {
  addToBundle, alertRecipient, BUNDLE_WINDOW_MS, EMPTY_BUNDLE, isBundleDue, liveDeferred, planAlertDelivery, type AlertCopy,
} from '../domain/alert-bundle';
import { prefsFor, type NotificationPrefs, type PlannedNotification } from '../domain/notification-plan';
import type { QuietHours } from '../domain/quiet-hours';
import { deliver } from './adapter';
import { makeAlertCopy } from './copy';
import { useNotificationPrefs } from './prefs-store';

export interface AlertNotifierDeps {
  readonly context: () => { member?: Member; prefs: NotificationPrefs; quietHours?: QuietHours };
  readonly deliver: (n: PlannedNotification, now: Date) => Promise<void>;
  readonly copy: () => AlertCopy;
  readonly now?: () => Date;
  readonly windowMs?: number;
}

/** Collects family alerts for `windowMs` and hands one bundled notification to `deliver`. */
export function createAlertNotifier(deps: AlertNotifierDeps) {
  const now = deps.now ?? clockNow;
  const windowMs = deps.windowMs ?? BUNDLE_WINDOW_MS;
  let bundle = EMPTY_BUNDLE;
  let deferred: readonly FamilyAlert[] = [];
  let deferredUntil: Date | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const clearTimer = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };

  const flush = () => {
    clearTimer();
    if (bundle.pending.length === 0) return;
    const at = now();
    const result = planAlertDelivery(bundle.pending, liveDeferred(deferred, deferredUntil, at), at, deps.context().quietHours, deps.copy());
    bundle = EMPTY_BUNDLE;
    deferred = result.deferred;
    deferredUntil = result.deferredUntil;
    // Best effort: the alert is already on the Today banner if the OS refuses the notification.
    deps.deliver(result.notification, at).catch(() => undefined);
  };

  const onAlert = (alert: FamilyAlert) => {
    const { member, prefs } = deps.context();
    if (!alertRecipient(alert, member, prefs)) return;
    bundle = addToBundle(bundle, alert, now().getTime());
    if (isBundleDue(bundle, now().getTime(), windowMs)) flush();
    else if (!timer) timer = setTimeout(flush, windowMs);
  };

  return { onAlert, flush, dispose: clearTimer };
}

const defaultDeps: AlertNotifierDeps = {
  context: () => {
    const s = useSession.getState();
    const member = selectCurrentMember(s);
    return { member, prefs: prefsFor(useNotificationPrefs.getState().byMember, member?.id), quietHours: s.household?.quietHours };
  },
  deliver,
  copy: () => makeAlertCopy((key, options) => i18n.t(key, { ...options, ns: 'content' })),
};

let stop: (() => void) | null = null;

export function startAlertNotifications(deps: AlertNotifierDeps = defaultDeps): () => void {
  if (stop) return stop;
  const notifier = createAlertNotifier(deps);
  const off = registerAlertListener(notifier.onAlert);
  stop = () => {
    off();
    notifier.dispose();
    stop = null;
  };
  return stop;
}
