import { useMemo } from 'react';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentMember, useSession } from '@/core/session/session-store';
import { careEnabled } from '@/core/session/types';
import type { TodayItem } from '@/core/today/types';
import type { IconName } from '@/core/ui/icons/paths';
import { buildDayPlan, type PlanEntry } from './domain/day-plan';
import type { PetData } from './domain/types';
import { usePetStore, type Actor, type PetActions } from './store';

export type Translate = (key: string, opts?: Record<string, unknown>) => string;

export function asTranslate(t: ReturnType<typeof useT>['t']): Translate {
  return (key, opts) => String(t(key, opts ?? {}));
}

/** Localised title / subtitle / icon for a plan entry (shared by Today and the schedule screen). */
export function describeEntry(e: PlanEntry, petName: string, t: Translate): { icon: IconName; title: string; subtitle?: string } {
  switch (e.kind) {
    case 'feed':
      return { icon: 'paw', title: t('today.feed', { pet: petName }), subtitle: `${e.food} · ${e.portion}` };
    case 'duty':
      return { icon: e.icon, title: t(`today.${e.duty}`, { pet: petName }) };
    case 'grooming':
      return { icon: 'bath', title: t('today.grooming', { pet: petName, kind: t(`groomKinds.${e.groom}`) }), subtitle: e.overdue ? t('due.overdue') : undefined };
    case 'medication':
      return { icon: e.med === 'licence' ? 'note' : 'pill', title: t('today.medication', { pet: petName, name: e.name }), subtitle: e.overdue ? t('due.overdue') : t(`medKinds.${e.med}`) };
    case 'appointment':
      return { icon: 'medical', title: t('today.appointment', { pet: petName }), subtitle: `${e.reason} · ${e.clinic}` };
  }
}

/** Mark a plan entry done through the store (the one place Today and the schedule screen complete things). */
export function completeEntry(e: PlanEntry, actor: Actor, actions: PetActions): void {
  switch (e.kind) {
    case 'feed':
      actions.logFed(e.refId, actor);
      return;
    case 'duty':
      actions.logCare(e.petId, e.duty, e.slot, actor);
      return;
    case 'grooming':
      actions.markGroomed(e.refId, actor);
      return;
    case 'medication':
      actions.markMedicationDone(e.refId, actor);
      return;
    case 'appointment':
      actions.completeAppointment(e.refId, actor);
  }
}

export function buildTodayItems(
  data: PetData, today: string, t: Translate, opts: { actor?: Actor; actions: PetActions },
): TodayItem[] {
  const names = new Map(data.pets.map((p) => [p.id, p]));
  const actor = opts.actor && can(opts.actor.role, 'care.log') ? opts.actor : undefined;
  return buildDayPlan(data, today).map((e) => {
    const pet = names.get(e.petId);
    const d = describeEntry(e, pet?.name ?? '', t);
    return {
      id: `carePet:${e.id}`,
      source: 'carePet',
      icon: d.icon,
      title: d.title,
      subtitle: d.subtitle,
      time: e.time,
      status: e.done ? 'done' : 'todo',
      urgent: (e.kind === 'grooming' || e.kind === 'medication') && e.overdue ? true : undefined,
      href: e.kind === 'feed' || e.kind === 'duty' ? '/care-pet/schedule' : `/care-pet/${e.petId}`,
      onComplete: actor && !e.done ? () => completeEntry(e, actor, opts.actions) : undefined,
    };
  });
}

const EMPTY: readonly TodayItem[] = [];

/** Today's feeds, walks / litter / cleaning, due grooming, meds and vet visits. */
export function useTodayItems(): readonly TodayItem[] {
  const { t } = useT('carePet');
  const household = useSession((s) => s.household);
  const me = useCurrentMember();
  const pets = usePetStore((s) => s.pets);
  const feedings = usePetStore((s) => s.feedings);
  const feedLogs = usePetStore((s) => s.feedLogs);
  const careLogs = usePetStore((s) => s.careLogs);
  const grooming = usePetStore((s) => s.grooming);
  const medications = usePetStore((s) => s.medications);
  const appointments = usePetStore((s) => s.appointments);
  const today = todayKey();
  const enabled = careEnabled(household, 'pets');
  const actor = useMemo<Actor | undefined>(() => (me ? { id: me.id, role: me.role } : undefined), [me]);
  return useMemo(() => {
    if (!enabled) return EMPTY;
    const data: PetData = { pets, feedings, feedLogs, careLogs, grooming, medications, appointments, healthNotes: [], remindedKeys: [] };
    return buildTodayItems(data, today, asTranslate(t), { actor, actions: usePetStore.getState() });
  }, [enabled, pets, feedings, feedLogs, careLogs, grooming, medications, appointments, today, t, actor]);
}
