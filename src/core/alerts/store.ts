import { createPersistedStore } from '@/core/data/persisted-store';
import { now } from '@/core/data/clock';
import { newId } from '@/core/data/ids';
import type { Role } from '@/core/session/types';

/**
 * Family alerts channel (ME2 missed dose, ME8 needs help now, MC3 picked up, MP7 pet health, B6 need help…).
 * Features call `notifyFamily`; the Today screen shows open alerts to family roles.
 * K1 (local notifications) hooks in via `registerAlertListener`.
 */
export type AlertSeverity = 'info' | 'warning' | 'urgent';
export type AlertAudience = 'family' | 'helper' | 'all';
export type AlertSource = 'tasks' | 'requests' | 'careElderly' | 'careChild' | 'carePet' | 'rest' | 'shopping' | 'pettyCash';

export interface FamilyAlert {
  readonly id: string;
  readonly source: AlertSource;
  readonly severity: AlertSeverity;
  readonly icon: string;
  readonly title: string; // user or localised text
  readonly titleLang?: string;
  readonly body?: string;
  readonly href?: string;
  readonly fromMemberId?: string;
  /** Who should see it. Default 'family' (owner, co-employer, family, viewer). 'helper' = helpers only. */
  readonly audience?: AlertAudience;
  readonly createdAt: string;
  readonly acknowledgedBy: readonly string[]; // member ids
}

export type NewAlert = Omit<FamilyAlert, 'id' | 'createdAt' | 'acknowledgedBy'>;

interface AlertsData {
  readonly alerts: readonly FamilyAlert[];
}
interface AlertsActions {
  notify: (a: NewAlert) => string;
  acknowledge: (id: string, memberId: string) => void;
  clear: (id: string) => void;
}

type Listener = (a: FamilyAlert) => void;
let listeners: readonly Listener[] = [];
export function registerAlertListener(fn: Listener): () => void {
  listeners = [...listeners, fn];
  return () => {
    listeners = listeners.filter((l) => l !== fn);
  };
}

const MAX_ALERTS = 200;

export const useAlerts = createPersistedStore<AlertsData, AlertsActions>('alerts', () => ({ alerts: [] }), (set, get) => ({
  notify: (a) => {
    const alert: FamilyAlert = { ...a, id: newId('al'), createdAt: now().toISOString(), acknowledgedBy: [] };
    set({ alerts: [alert, ...get().alerts].slice(0, MAX_ALERTS) });
    listeners.forEach((l) => l(alert));
    return alert.id;
  },
  acknowledge: (id, memberId) =>
    set({
      alerts: get().alerts.map((x) =>
        x.id === id && !x.acknowledgedBy.includes(memberId) ? { ...x, acknowledgedBy: [...x.acknowledgedBy, memberId] } : x,
      ),
    }),
  clear: (id) => set({ alerts: get().alerts.filter((x) => x.id !== id) }),
}));

/** Notify every family member (owner, co-employer, family, viewer). Returns the alert id. */
export function notifyFamily(a: NewAlert): string {
  return useAlerts.getState().notify(a);
}

/** Notify the helper(s) (e.g. her rest-day swap was approved). Returns the alert id. */
export function notifyHelper(a: Omit<NewAlert, 'audience'>): string {
  return useAlerts.getState().notify({ ...a, audience: 'helper' });
}

/** Is this alert meant for a member with this role? */
export function alertVisibleTo(a: FamilyAlert, role: Role): boolean {
  const audience = a.audience ?? 'family';
  if (audience === 'all') return true;
  return audience === 'helper' ? role === 'helper' : role !== 'helper';
}

/** Open (unacknowledged) alerts for a member; pass `role` to also filter by audience. */
export function openAlertsFor(alerts: readonly FamilyAlert[], memberId: string, role?: Role): FamilyAlert[] {
  return alerts.filter((a) => !a.acknowledgedBy.includes(memberId) && (role === undefined || alertVisibleTo(a, role)));
}
