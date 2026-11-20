import { notifyFamily, notifyHelper } from '@/core/alerts/store';
import { createTask, removeTask } from '@/core/contracts/tasks';
import { addToShopping } from '@/core/contracts/shopping';
import { now, todayKey } from '@/core/data/clock';
import { newId } from '@/core/data/ids';
import { createPersistedStore } from '@/core/data/persisted-store';
import { i18n } from '@/core/i18n';
import { can, type Action } from '@/core/session/permissions';
import { selectCurrentMember, useSession } from '@/core/session/session-store';
import { buildChecklist, toggleItem } from './domain/appointments';
import { checkMeal } from './domain/diet';
import { findMissedDoses, needsRestockRequest, remainingAfterDose } from './domain/doses';
import { DEFAULT_THRESHOLDS, checkReading, formatReading, type RangeStatus } from './domain/readings';
import { ROUTINE_TEMPLATES, routineToTaskDraft } from './domain/routines';
import {
  appointmentInputSchema, firstErrorKey, mealInputSchema, medicationInputSchema, profileInputSchema, readingInputSchema,
  routineInputSchema, thresholdsSchema, wellbeingInputSchema,
  type AppointmentInput, type MealInput, type MedicationInput, type ProfileInput, type ReadingInput, type RoutineInput,
  type WellbeingInput,
} from './domain/schemas';
import type { Diet, Thresholds } from './domain/types';
import { incidentSeverity, upsertCheck } from './domain/wellbeing';
import { seedCareElderly, type CareElderlyData } from './seed';

export type Result<T = string> = { ok: true; value: T } | { ok: false; error: string };

export interface CareElderlyActions {
  saveProfile: (input: ProfileInput, id?: string) => Result;
  removeProfile: (id: string) => Result<true>;
  setThresholds: (elderlyId: string, thresholds: Thresholds) => Result<true>;
  addMedication: (elderlyId: string, input: MedicationInput) => Result;
  updateMedication: (id: string, input: MedicationInput) => Result;
  stopMedication: (id: string) => Result<true>;
  markGiven: (medicationId: string, dateKey: string, time: string) => Result;
  undoGiven: (doseId: string) => Result<true>;
  reportLow: (medicationId: string) => Result<true>;
  refill: (medicationId: string, stock: number) => Result<true>;
  checkMissedDoses: () => number;
  remindDose: (medicationId: string, time: string) => Result;
  logMeal: (elderlyId: string, input: MealInput) => Result<readonly Diet[]>;
  addReading: (elderlyId: string, input: ReadingInput) => Result<RangeStatus>;
  addAppointment: (elderlyId: string, input: AppointmentInput) => Result;
  removeAppointment: (id: string) => Result<true>;
  toggleChecklist: (appointmentId: string, itemId: string) => Result<true>;
  markAttended: (appointmentId: string) => Result<true>;
  addRoutine: (elderlyId: string, input: RoutineInput) => Result;
  removeRoutine: (id: string) => Result<true>;
  markRoutineDone: (routineId: string, dateKey?: string) => Result<true>;
  saveWellbeing: (elderlyId: string, input: WellbeingInput) => Result;
  needsHelpNow: (elderlyId: string) => Result;
}

export type CareElderlyState = CareElderlyData & CareElderlyActions;

const NS = 'careElderly';
const tr = (key: string, opts?: Record<string, unknown>) => i18n.t(`${NS}:${key}`, opts ?? {}) as string;
const me = () => selectCurrentMember(useSession.getState());
const fail = (error: string) => ({ ok: false, error }) as const;
const ok = <T>(value: T) => ({ ok: true, value }) as const;
const denied = (action: Action) => !can(me()?.role ?? 'viewer', action);

export const useCareElderly = createPersistedStore<CareElderlyData, CareElderlyActions>(NS, seedCareElderly, (set, get) => {
  const profileName = (elderlyId: string) => get().profiles.find((p) => p.id === elderlyId)?.name ?? '';
  const hasProfile = (elderlyId: string) => get().profiles.some((p) => p.id === elderlyId);
  const alert = (a: Omit<Parameters<typeof notifyFamily>[0], 'source' | 'titleLang' | 'fromMemberId'>) =>
    notifyFamily({ ...a, source: 'careElderly', titleLang: i18n.language, fromMemberId: me()?.id });

  const requestRestock = (medicationId: string) => {
    const med = get().medications.find((m) => m.id === medicationId);
    if (!med) return;
    addToShopping({
      name: med.name, lang: med.lang, quantity: med.dose, category: 'pharmacy', requestedBy: me()?.id, source: 'careElderly',
    });
    set({ medications: get().medications.map((m) => (m.id === medicationId ? { ...m, restockRequestedAt: now().toISOString() } : m)) });
  };

  const updateAppointment = (id: string, fn: (a: CareElderlyData['appointments'][number]) => CareElderlyData['appointments'][number]) =>
    set({ appointments: get().appointments.map((a) => (a.id === id ? fn(a) : a)) });
  const findAppointment = (id: string) => get().appointments.find((a) => a.id === id);

  return {
    saveProfile: (input, id) => {
      if (denied('care.configure')) return fail('errors.denied');
      const parsed = profileInputSchema.safeParse(input);
      if (!parsed.success) return fail(firstErrorKey(parsed) as string);
      const existing = id ? get().profiles.find((p) => p.id === id) : undefined;
      if (id && !existing) return fail('errors.notFound');
      const profile = { ...parsed.data, id: existing?.id ?? newId('el'), thresholds: existing?.thresholds ?? DEFAULT_THRESHOLDS };
      set({ profiles: existing ? get().profiles.map((p) => (p.id === id ? profile : p)) : [...get().profiles, profile] });
      return ok(profile.id);
    },
    removeProfile: (id) => {
      if (denied('care.configure')) return fail('errors.denied');
      const s = get();
      s.routines.forEach((r) => {
        if (r.elderlyId === id && r.taskId) removeTask(r.taskId);
      });
      set({
        profiles: s.profiles.filter((p) => p.id !== id),
        medications: s.medications.filter((m) => m.elderlyId !== id),
        doses: s.doses.filter((d) => d.elderlyId !== id),
        meals: s.meals.filter((m) => m.elderlyId !== id),
        readings: s.readings.filter((r) => r.elderlyId !== id),
        appointments: s.appointments.filter((a) => a.elderlyId !== id),
        routines: s.routines.filter((r) => r.elderlyId !== id),
        wellbeing: s.wellbeing.filter((w) => w.elderlyId !== id),
      });
      return ok(true);
    },
    setThresholds: (elderlyId, thresholds) => {
      if (denied('care.configure')) return fail('errors.denied');
      const parsed = thresholdsSchema.safeParse(thresholds);
      if (!parsed.success) return fail(firstErrorKey(parsed) as string);
      if (!hasProfile(elderlyId)) return fail('errors.notFound');
      set({ profiles: get().profiles.map((p) => (p.id === elderlyId ? { ...p, thresholds: parsed.data } : p)) });
      return ok(true);
    },
    addMedication: (elderlyId, input) => {
      if (denied('care.configure')) return fail('errors.denied');
      if (!hasProfile(elderlyId)) return fail('errors.notFound');
      const parsed = medicationInputSchema.safeParse(input);
      if (!parsed.success) return fail(firstErrorKey(parsed) as string);
      const med = { ...parsed.data, id: newId('med'), elderlyId, active: true, startedAt: now().toISOString() };
      set({ medications: [...get().medications, med] });
      return ok(med.id);
    },
    updateMedication: (id, input) => {
      if (denied('care.configure')) return fail('errors.denied');
      const existing = get().medications.find((m) => m.id === id);
      if (!existing) return fail('errors.notFound');
      const parsed = medicationInputSchema.safeParse(input);
      if (!parsed.success) return fail(firstErrorKey(parsed) as string);
      const next = { ...existing, ...parsed.data, restockRequestedAt: undefined };
      set({ medications: get().medications.map((m) => (m.id === id ? next : m)) });
      return ok(id);
    },
    stopMedication: (id) => {
      if (denied('care.configure')) return fail('errors.denied');
      if (!get().medications.some((m) => m.id === id)) return fail('errors.notFound');
      set({ medications: get().medications.map((m) => (m.id === id ? { ...m, active: false } : m)) });
      return ok(true);
    },
    markGiven: (medicationId, dateKey, time) => {
      const who = me();
      if (!who || denied('care.log')) return fail('errors.denied');
      const med = get().medications.find((m) => m.id === medicationId);
      if (!med) return fail('errors.notFound');
      const existing = get().doses.find((d) => d.medicationId === medicationId && d.dateKey === dateKey && d.time === time);
      if (existing) return ok(existing.id);
      const stock = remainingAfterDose(med);
      const dose = {
        id: newId('dose'), medicationId, elderlyId: med.elderlyId, dateKey, time, givenAt: now().toISOString(), givenBy: who.id,
        stockUsed: (med.stock ?? 0) - (stock ?? 0),
      };
      const nextMed = { ...med, stock };
      set({ doses: [...get().doses, dose], medications: get().medications.map((m) => (m.id === medicationId ? nextMed : m)) });
      if (needsRestockRequest(nextMed)) requestRestock(medicationId);
      return ok(dose.id);
    },
    undoGiven: (doseId) => {
      const who = me();
      const dose = get().doses.find((d) => d.id === doseId);
      if (!who || !dose || denied('care.log')) return fail('errors.denied');
      if (dose.givenBy !== who.id && denied('care.configure')) return fail('errors.denied');
      set({
        doses: get().doses.filter((d) => d.id !== doseId),
        medications: get().medications.map((m) =>
          m.id === dose.medicationId && m.stock !== undefined ? { ...m, stock: m.stock + (dose.stockUsed ?? m.unitsPerDose) } : m,
        ),
      });
      return ok(true);
    },
    reportLow: (medicationId) => {
      if (denied('care.log')) return fail('errors.denied');
      const med = get().medications.find((m) => m.id === medicationId);
      if (!med) return fail('errors.notFound');
      if (med.restockRequestedAt) return fail('errors.alreadyRequested');
      requestRestock(medicationId);
      return ok(true);
    },
    refill: (medicationId, stock) => {
      if (denied('care.log')) return fail('errors.denied');
      if (!Number.isInteger(stock) || stock < 0 || stock > 10_000) return fail('errors.stock');
      set({
        medications: get().medications.map((m) => (m.id === medicationId ? { ...m, stock, restockRequestedAt: undefined } : m)),
      });
      return ok(true);
    },
    checkMissedDoses: () => {
      const s = get();
      const missed = findMissedDoses(s.medications, s.doses, now()).filter((d) => !s.alertedDoseKeys.includes(d.key));
      if (missed.length === 0) return 0;
      missed.forEach((d) => {
        const med = s.medications.find((m) => m.id === d.medicationId);
        alert({
          severity: 'warning', icon: '💊',
          title: tr('alerts.missedDose', { name: profileName(d.elderlyId), medicine: med?.name ?? '', time: d.time }),
          href: `/care-elderly/${d.elderlyId}/medicines`,
        });
      });
      set({ alertedDoseKeys: [...s.alertedDoseKeys, ...missed.map((d) => d.key)].slice(-500) });
      return missed.length;
    },
    remindDose: (medicationId, time) => {
      const who = me();
      if (!who || denied('care.configure')) return fail('errors.denied');
      const med = get().medications.find((m) => m.id === medicationId);
      if (!med) return fail('errors.notFound');
      const id = notifyHelper({
        source: 'careElderly', severity: 'warning', icon: '💊', titleLang: i18n.language, fromMemberId: who.id,
        title: tr('alerts.remind', { name: profileName(med.elderlyId), medicine: med.name, time }),
        href: `/care-elderly/${med.elderlyId}/medicines`,
      });
      return ok(id);
    },
    logMeal: (elderlyId, input) => {
      const who = me();
      if (!who || denied('care.log')) return fail('errors.denied');
      const profile = get().profiles.find((p) => p.id === elderlyId);
      if (!profile) return fail('errors.notFound');
      const parsed = mealInputSchema.safeParse(input);
      if (!parsed.success) return fail(firstErrorKey(parsed) as string);
      const { tags, violations } = checkMeal(profile.diets, parsed.data.text, parsed.data.tags);
      const log = { ...parsed.data, tags, warnings: violations, id: newId('meal'), elderlyId, at: now().toISOString(), loggedBy: who.id };
      set({ meals: [log, ...get().meals].slice(0, 1000) });
      return ok(violations);
    },
    addReading: (elderlyId, input) => {
      const who = me();
      if (!who || denied('care.log')) return fail('errors.denied');
      const profile = get().profiles.find((p) => p.id === elderlyId);
      if (!profile) return fail('errors.notFound');
      const parsed = readingInputSchema.safeParse(input);
      if (!parsed.success) return fail(firstErrorKey(parsed) as string);
      const reading = { ...parsed.data, id: newId('rd'), elderlyId, at: now().toISOString(), loggedBy: who.id };
      set({ readings: [...get().readings, reading].slice(-1000) });
      const status = checkReading(reading, profile.thresholds);
      if (status !== 'ok') {
        alert({
          severity: 'warning', icon: '🩺',
          title: tr(`alerts.reading.${status}`, { name: profile.name, kind: tr(`readings.kinds.${reading.kind}`) }),
          body: formatReading(reading),
          href: `/care-elderly/${elderlyId}/readings`,
        });
      }
      return ok(status);
    },
    addAppointment: (elderlyId, input) => {
      if (denied('care.configure')) return fail('errors.denied');
      if (!hasProfile(elderlyId)) return fail('errors.notFound');
      const parsed = appointmentInputSchema.safeParse(input);
      if (!parsed.success) return fail(firstErrorKey(parsed) as string);
      const { extraItems, ...rest } = parsed.data;
      const appt = { ...rest, id: newId('appt'), elderlyId, checklist: buildChecklist(extraItems), attended: false };
      set({ appointments: [...get().appointments, appt] });
      return ok(appt.id);
    },
    removeAppointment: (id) => {
      if (denied('care.configure')) return fail('errors.denied');
      if (!findAppointment(id)) return fail('errors.notFound');
      set({ appointments: get().appointments.filter((a) => a.id !== id) });
      return ok(true);
    },
    toggleChecklist: (appointmentId, itemId) => {
      if (denied('care.log')) return fail('errors.denied');
      if (!findAppointment(appointmentId)?.checklist.some((i) => i.id === itemId)) return fail('errors.notFound');
      updateAppointment(appointmentId, (a) => toggleItem(a, itemId));
      return ok(true);
    },
    markAttended: (appointmentId) => {
      if (denied('care.log')) return fail('errors.denied');
      if (!findAppointment(appointmentId)) return fail('errors.notFound');
      updateAppointment(appointmentId, (a) => ({ ...a, attended: true }));
      return ok(true);
    },
    addRoutine: (elderlyId, input) => {
      const who = me();
      if (!who || denied('care.configure')) return fail('errors.denied');
      if (!hasProfile(elderlyId)) return fail('errors.notFound');
      const parsed = routineInputSchema.safeParse(input);
      if (!parsed.success) return fail(firstErrorKey(parsed) as string);
      const base = { ...parsed.data, id: newId('rt'), elderlyId };
      const tpl = ROUTINE_TEMPLATES[base.kind];
      const taskId = createTask(
        routineToTaskDraft(base, {
          title: tr('routines.taskTitle', { routine: tr(`routines.kinds.${base.kind}`), name: profileName(elderlyId) }),
          lang: i18n.language,
          steps: tpl.stepKeys.map((k) => tr(`routines.steps.${base.kind}.${k}`)),
          createdBy: who.id,
        }),
      );
      const routine = taskId ? { ...base, taskId } : base;
      set({ routines: [...get().routines, routine] });
      return ok(routine.id);
    },
    removeRoutine: (id) => {
      if (denied('care.configure')) return fail('errors.denied');
      const routine = get().routines.find((r) => r.id === id);
      if (!routine) return fail('errors.notFound');
      if (routine.taskId) removeTask(routine.taskId);
      set({ routines: get().routines.filter((r) => r.id !== id) });
      return ok(true);
    },
    markRoutineDone: (routineId, dateKey = todayKey()) => {
      const who = me();
      if (!who || denied('care.log')) return fail('errors.denied');
      if (get().routineDone.some((d) => d.routineId === routineId && d.dateKey === dateKey)) return ok(true);
      set({ routineDone: [...get().routineDone, { routineId, dateKey, by: who.id }].slice(-1000) });
      return ok(true);
    },
    saveWellbeing: (elderlyId, input) => {
      const who = me();
      if (!who || denied('care.log')) return fail('errors.denied');
      if (!hasProfile(elderlyId)) return fail('errors.notFound');
      const parsed = wellbeingInputSchema.safeParse(input);
      if (!parsed.success) return fail(firstErrorKey(parsed) as string);
      const check = { ...parsed.data, id: newId('wb'), elderlyId, dateKey: todayKey(), at: now().toISOString(), by: who.id };
      const next = upsertCheck(get().wellbeing, check);
      set({ wellbeing: next.slice(-400) });
      const incident = parsed.data.incident;
      if (incident) {
        alert({
          severity: incidentSeverity(incident.kind), icon: incident.kind === 'fall' ? '🆘' : '⚠️',
          title: tr(`alerts.incident.${incident.kind}`, { name: profileName(elderlyId) }),
          body: incident.note || undefined,
          href: `/care-elderly/${elderlyId}`,
        });
      }
      const saved = next.find((c) => c.elderlyId === elderlyId && c.dateKey === check.dateKey);
      return ok(saved?.id ?? check.id);
    },
    needsHelpNow: (elderlyId) => {
      const who = me();
      const profile = get().profiles.find((p) => p.id === elderlyId);
      const self = !!who && profile?.memberId === who.id;
      if (!who || (denied('care.emergency') && !self)) return fail('errors.denied');
      if (!profile) return fail('errors.notFound');
      const id = alert({
        severity: 'urgent', icon: '🚨',
        title: self ? tr('alerts.needsHelpSelf', { name: profile.name }) : tr('alerts.needsHelp', { name: profile.name, who: who.displayName }),
        href: `/care-elderly/${elderlyId}`,
      });
      return ok(id);
    },
  };
});

