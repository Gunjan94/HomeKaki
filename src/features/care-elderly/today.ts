import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { now, todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import type { TodayItem } from '@/core/today/types';
import { appointmentsOn } from './domain/appointments';
import { doseStatus, scheduledDoses } from './domain/doses';
import { ROUTINE_TEMPLATES, isRoutineDone } from './domain/routines';
import { toTime } from './format';
import { useElderlyEnabled, useMissedDoseWatcher } from './hooks';
import { useCareElderly, type CareElderlyState } from './store';

type Translate = (key: string, opts?: Record<string, unknown>) => string;

export type TodaySlice = Pick<
  CareElderlyState, 'profiles' | 'medications' | 'doses' | 'routines' | 'routineDone' | 'appointments' | 'markGiven' | 'markRoutineDone' | 'markAttended'
>;

/** Today's doses, routines (not already handed to the tasks feature) and appointments. */
export function buildTodayItems(s: TodaySlice, ctx: { t: Translate; canLog: boolean; at: Date; dateKey: string }): TodayItem[] {
  const { t, canLog, at, dateKey } = ctx;
  const nameOf = (id: string) => s.profiles.find((p) => p.id === id)?.name ?? '';
  const known = new Set(s.profiles.map((p) => p.id));

  const doses: TodayItem[] = scheduledDoses(s.medications.filter((m) => known.has(m.elderlyId)), dateKey).map((d) => {
    const med = s.medications.find((m) => m.id === d.medicationId);
    const status = doseStatus(d, s.doses, at);
    return {
      id: `careElderly:dose:${d.key}`,
      source: 'careElderly',
      icon: 'pill',
      title: med?.name ?? '',
      titleLang: med?.lang,
      subtitle: [nameOf(d.elderlyId), med?.dose, med ? t(`food.${med.food}`) : undefined, status === 'missed' ? t('medicines.status.missed') : undefined]
        .filter(Boolean)
        .join(' · '),
      time: d.time,
      status: status === 'given' ? 'done' : 'todo',
      urgent: status === 'missed',
      href: `/care-elderly/${d.elderlyId}/medicines`,
      onComplete: canLog && status !== 'given' ? () => void s.markGiven(d.medicationId, d.dateKey, d.time) : undefined,
    };
  });

  const routines: TodayItem[] = s.routines
    .filter((r) => !r.taskId && known.has(r.elderlyId))
    .map((r) => {
      const done = isRoutineDone(s.routineDone, r.id, dateKey);
      return {
        id: `careElderly:routine:${r.id}:${dateKey}`,
        source: 'careElderly',
        icon: ROUTINE_TEMPLATES[r.kind].icon,
        title: t(`routines.kinds.${r.kind}`),
        subtitle: nameOf(r.elderlyId),
        time: r.time,
        status: done ? 'done' : 'todo',
        href: `/care-elderly/${r.elderlyId}/routines`,
        onComplete: canLog && !done ? () => void s.markRoutineDone(r.id, dateKey) : undefined,
      };
    });

  const appointments: TodayItem[] = appointmentsOn(s.appointments.filter((a) => known.has(a.elderlyId)), dateKey).map((a) => ({
    id: `careElderly:appt:${a.id}`,
    source: 'careElderly',
    icon: 'medical',
    title: a.clinicName,
    titleLang: a.lang,
    subtitle: `${nameOf(a.elderlyId)} · ${t(`appointments.places.${a.place}`)}`,
    time: toTime(a.at),
    status: a.attended ? 'done' : 'todo',
    href: `/care-elderly/${a.elderlyId}/appointments`,
    onComplete: canLog && !a.attended ? () => void s.markAttended(a.id) : undefined,
  }));

  return [...doses, ...routines, ...appointments];
}

export function useTodayItems(): readonly TodayItem[] {
  const { t } = useT('careElderly');
  const enabled = useElderlyEnabled();
  const canLog = can(useCurrentRole(), 'care.log');
  const state = useCareElderly(
    useShallow((s): TodaySlice => ({
      profiles: s.profiles, medications: s.medications, doses: s.doses, routines: s.routines, routineDone: s.routineDone,
      appointments: s.appointments, markGiven: s.markGiven, markRoutineDone: s.markRoutineDone, markAttended: s.markAttended,
    })),
  );
  useMissedDoseWatcher(enabled);
  const dateKey = todayKey();
  return useMemo(
    () => {
      if (!enabled) return EMPTY;
      const translate: Translate = (key, opts) => t(key, opts ?? {}) as string;
      return buildTodayItems(state, { t: translate, canLog, at: now(), dateKey });
    },
    [enabled, state, t, canLog, dateKey],
  );
}

const EMPTY: readonly TodayItem[] = [];
