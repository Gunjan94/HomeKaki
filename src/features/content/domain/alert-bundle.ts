import type { AlertSeverity, FamilyAlert } from '@/core/alerts/store';
import { isFamilyRole } from '@/core/session/permissions';
import type { Member } from '@/core/session/types';
import type { NotificationPrefs, PlannedNotification } from './notification-plan';
import { isInQuietHours, quietHoursEnd, type QuietHours } from './quiet-hours';

export const BUNDLE_WINDOW_MS = 60_000;
export const QUIET_BUNDLE_ID = 'hk-alert-quiet';

export interface BundleState {
  readonly pending: readonly FamilyAlert[];
  readonly openedAt: number | null;
}

export const EMPTY_BUNDLE: BundleState = { pending: [], openedAt: null };

export interface AlertCopy {
  bundleTitle: (count: number) => string;
}

const SEVERITY_RANK: Readonly<Record<AlertSeverity, number>> = { info: 0, warning: 1, urgent: 2 };

export function addToBundle(state: BundleState, alert: FamilyAlert, nowMs: number): BundleState {
  return { pending: [...state.pending, alert], openedAt: state.openedAt ?? nowMs };
}

/** Flush when the window has elapsed, or straight away if anything urgent is waiting. */
export function isBundleDue(state: BundleState, nowMs: number, windowMs = BUNDLE_WINDOW_MS): boolean {
  if (state.pending.length === 0 || state.openedAt === null) return false;
  return state.pending.some((a) => a.severity === 'urgent') || nowMs - state.openedAt >= windowMs;
}

export function composeBundle(alerts: readonly FamilyAlert[], copy: AlertCopy) {
  const severity = alerts.reduce<AlertSeverity>((max, a) => (SEVERITY_RANK[a.severity] > SEVERITY_RANK[max] ? a.severity : max), 'info');
  if (alerts.length === 1) {
    const [a] = alerts;
    return { title: `${a.icon} ${a.title}`, body: a.body ?? '', severity, href: a.href };
  }
  return { title: copy.bundleTitle(alerts.length), body: alerts.map((a) => `${a.icon} ${a.title}`).join('\n'), severity, href: undefined };
}

export interface AlertDelivery {
  readonly notification: PlannedNotification;
  /** Alerts held back until quiet hours end (re-sent together as one notification). */
  readonly deferred: readonly FamilyAlert[];
  /** When the deferred alerts are delivered; after that they must not be bundled again. */
  readonly deferredUntil: Date | null;
}

/** Deferred alerts still waiting for their quiet-hours notification (none once it has gone out). */
export function liveDeferred(deferred: readonly FamilyAlert[], until: Date | null, now: Date): readonly FamilyAlert[] {
  return until && now.getTime() >= until.getTime() ? [] : deferred;
}

/**
 * Outside quiet hours: deliver now with sound. Inside quiet hours: hold non-urgent alerts until quiet hours
 * end (merged into one notification); urgent alerts are shown at once but silently, so nothing pings.
 */
export function planAlertDelivery(
  bundle: readonly FamilyAlert[],
  deferred: readonly FamilyAlert[],
  now: Date,
  quiet: QuietHours | undefined,
  copy: AlertCopy,
): AlertDelivery {
  const quietNow = isInQuietHours(now, quiet);
  const urgent = bundle.some((a) => a.severity === 'urgent');
  if (quietNow && !urgent) {
    const all = [...deferred, ...bundle];
    const c = composeBundle(all, copy);
    const until = quietHoursEnd(now, quiet);
    return {
      notification: { id: QUIET_BUNDLE_ID, at: until, title: c.title, body: c.body, silent: false, ...(c.href ? { data: { href: c.href } } : {}) },
      deferred: all,
      deferredUntil: until,
    };
  }
  const c = composeBundle(bundle, copy);
  return {
    notification: { id: `hk-alert-${bundle[0].id}`, at: now, title: c.title, body: c.body, silent: quietNow, ...(c.href ? { data: { href: c.href } } : {}) },
    deferred: quietNow ? deferred : [],
    deferredUntil: quietNow && deferred.length > 0 ? quietHoursEnd(now, quiet) : null,
  };
}

/** Family alerts go to family roles and viewers (as on the Today banner), never back to the sender. */
export function alertRecipient(alert: FamilyAlert, member: Member | undefined, prefs: NotificationPrefs): boolean {
  if (!member || !prefs.enabled || !prefs.familyAlerts) return false;
  if (alert.fromMemberId === member.id) return false;
  return isFamilyRole(member.role) || member.role === 'viewer';
}
