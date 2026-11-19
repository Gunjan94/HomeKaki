import { notifyFamily } from '@/core/alerts/store';
import { createTask, removeTask } from '@/core/contracts/tasks';
import { now, todayKey } from '@/core/data/clock';
import { newId } from '@/core/data/ids';
import { createPersistedStore } from '@/core/data/persisted-store';
import { i18n } from '@/core/i18n';
import { can, type Action } from '@/core/session/permissions';
import type { Role } from '@/core/session/types';
import { parseAppointment, type Appointment } from './domain/appointments';
import { FEVER_C, openNap, parseBabyEntry, type BabyLog } from './domain/baby-log';
import type { Checkin, CheckinKind } from './domain/checkins';
import { canSendDailyNote, parseDailyNote, type DailyNote } from './domain/daily-notes';
import { parseMeal, type Meal } from './domain/meals';
import { findAuthorizedPickup, parseChildProfile, type Child } from './domain/profile';
import { parseRoutine, type Routine } from './domain/routines';
import { parseSchoolItem, type SchoolItem } from './domain/school-items';
import { hhmm } from './domain/time';
import { parseTimetableEntry, timetableToTaskDrafts, type TaskLabels, type TimetableEntry } from './domain/timetable';
import {
  seedAppointments, seedBabyLogs, seedChildren, seedDailyNotes, seedMeals, seedRoutines, seedSchoolItems, seedTimetable,
} from './seed';

export interface Actor {
  readonly id: string;
  readonly role: Role;
}

export type ActionResult = { readonly ok: true; readonly id: string } | { readonly ok: false; readonly issues: readonly string[] };

export interface CareChildData {
  readonly children: readonly Child[];
  readonly timetable: readonly TimetableEntry[];
  /** timetable entry id → task id created through the tasks contract */
  readonly timetableTaskIds: Readonly<Record<string, string>>;
  readonly checkins: readonly Checkin[];
  readonly meals: readonly Meal[];
  readonly routines: readonly Routine[];
  readonly babyLogs: readonly BabyLog[];
  readonly schoolItems: readonly SchoolItem[];
  readonly appointments: readonly Appointment[];
  readonly dailyNotes: readonly DailyNote[];
  /** "<dateKey>|<item key>" for Today items ticked off (routines, lunchbox, reminders). */
  readonly completions: readonly string[];
}

export type LabelsInput = Omit<TaskLabels, 'createdBy'>;

export interface CareChildActions {
  saveChild: (input: unknown, actor: Actor, id?: string) => ActionResult;
  removeChild: (id: string, actor: Actor) => ActionResult;
  setDailyNotesEnabled: (childId: string, enabled: boolean, actor: Actor) => ActionResult;
  addTimetableEntry: (input: unknown, actor: Actor, labels: LabelsInput) => ActionResult;
  removeTimetableEntry: (id: string, actor: Actor) => ActionResult;
  createMissingTasks: (childId: string, actor: Actor, labels: LabelsInput) => number;
  checkIn: (childId: string, kind: CheckinKind, actor: Actor, opts?: { entryId?: string; collectedBy?: string }) => ActionResult;
  addMeal: (input: unknown, actor: Actor) => ActionResult;
  removeMeal: (id: string, actor: Actor) => ActionResult;
  addRoutine: (input: unknown, actor: Actor) => ActionResult;
  removeRoutine: (id: string, actor: Actor) => ActionResult;
  logBaby: (childId: string, entry: unknown, actor: Actor) => ActionResult;
  endNap: (childId: string, actor: Actor) => ActionResult;
  addSchoolItem: (input: unknown, actor: Actor) => ActionResult;
  setSchoolItemDone: (id: string, actor: Actor) => ActionResult;
  askParent: (id: string, actor: Actor) => ActionResult;
  addAppointment: (input: unknown, actor: Actor) => ActionResult;
  markAppointmentDone: (id: string, actor: Actor) => ActionResult;
  sendDailyNote: (childId: string, input: unknown, actor: Actor) => ActionResult;
  complete: (key: string, actor: Actor) => ActionResult;
}

export type CareChildState = CareChildData & CareChildActions;

const seed = (): CareChildData => ({
  children: seedChildren(),
  timetable: seedTimetable(),
  timetableTaskIds: {},
  checkins: [],
  meals: seedMeals(),
  routines: seedRoutines(),
  babyLogs: seedBabyLogs(),
  schoolItems: seedSchoolItems(),
  appointments: seedAppointments(),
  dailyNotes: seedDailyNotes(),
  completions: [],
});

const MAX_COMPLETIONS = 500;
const FORBIDDEN: ActionResult = { ok: false, issues: ['forbidden'] };
const NOT_FOUND: ActionResult = { ok: false, issues: ['notFound'] };

/** Helper-to-parent messages (ask a parent, daily note) — the matrix grants this to the helper only. */
export const REPORT_TO_PARENTS: Action = 'requests.create';

export function completionKey(dateKey: string, key: string): string {
  return `${dateKey}|${key}`;
}

/** Localised alert text in the sender's language; `titleLang` lets readers translate it (J2). */
function alertText(key: string, vars: Record<string, string>): { title: string; titleLang: string } {
  return { title: i18n.t(`careChild:alerts.${key}`, vars), titleLang: i18n.language || 'en' };
}

export const useCareChild = createPersistedStore<CareChildData, CareChildActions>('careChild', seed, (set, get) => {
  const allowed = (actor: Actor, action: Action) => can(actor.role, action);
  const childOf = (id: string) => get().children.find((c) => c.id === id);
  const exists = (xs: readonly { id: string }[], id: string) => xs.some((x) => x.id === id);

  const unlinkTasks = (entryIds: readonly string[]): Readonly<Record<string, string>> => {
    const links = get().timetableTaskIds;
    entryIds.forEach((id) => {
      if (links[id]) removeTask(links[id]);
    });
    return Object.fromEntries(Object.entries(links).filter(([entryId]) => !entryIds.includes(entryId)));
  };

  const createTasksFor = (child: Child, entries: readonly TimetableEntry[], actor: Actor, labels: LabelsInput): number => {
    const created: Record<string, string> = {};
    const pending = entries.filter((e) => !get().timetableTaskIds[e.id]);
    timetableToTaskDrafts(child, pending, { ...labels, createdBy: actor.id }).forEach((draft) => {
      const entryId = draft.templateId?.split(':').at(-1);
      const taskId = createTask(draft);
      if (entryId && taskId) created[entryId] = taskId;
    });
    if (Object.keys(created).length) set({ timetableTaskIds: { ...get().timetableTaskIds, ...created } });
    return Object.keys(created).length;
  };

  return {
    saveChild: (input, actor, id) => {
      if (!allowed(actor, 'care.configure')) return FORBIDDEN;
      const r = parseChildProfile(input, todayKey());
      if (!r.ok) return r;
      if (id) {
        if (!childOf(id)) return NOT_FOUND;
        set({ children: get().children.map((c) => (c.id === id ? { ...r.value, id } : c)) });
        return { ok: true, id };
      }
      const child: Child = { ...r.value, id: newId('ch') };
      set({ children: [...get().children, child] });
      return { ok: true, id: child.id };
    },

    removeChild: (id, actor) => {
      if (!allowed(actor, 'care.configure')) return FORBIDDEN;
      if (!childOf(id)) return NOT_FOUND;
      const s = get();
      const timetableTaskIds = unlinkTasks(s.timetable.filter((e) => e.childId === id).map((e) => e.id));
      set({
        children: s.children.filter((c) => c.id !== id),
        timetable: s.timetable.filter((e) => e.childId !== id),
        timetableTaskIds,
        meals: s.meals.filter((m) => m.childId !== id),
        routines: s.routines.filter((r) => r.childId !== id),
        schoolItems: s.schoolItems.filter((i) => i.childId !== id),
        appointments: s.appointments.filter((a) => a.childId !== id),
        checkins: s.checkins.filter((c) => c.childId !== id),
        babyLogs: s.babyLogs.filter((l) => l.childId !== id),
        dailyNotes: s.dailyNotes.filter((n) => n.childId !== id),
      });
      return { ok: true, id };
    },

    setDailyNotesEnabled: (childId, enabled, actor) => {
      if (!allowed(actor, 'care.configure')) return FORBIDDEN;
      if (!childOf(childId)) return NOT_FOUND;
      set({ children: get().children.map((c) => (c.id === childId ? { ...c, dailyNotesEnabled: enabled } : c)) });
      return { ok: true, id: childId };
    },

    addTimetableEntry: (input, actor, labels) => {
      if (!allowed(actor, 'care.configure')) return FORBIDDEN;
      const r = parseTimetableEntry(input);
      if (!r.ok) return r;
      const child = childOf(r.value.childId);
      if (!child) return NOT_FOUND;
      const entry: TimetableEntry = { ...r.value, id: newId('tt') };
      set({ timetable: [...get().timetable, entry] });
      createTasksFor(child, [entry], actor, labels);
      return { ok: true, id: entry.id };
    },

    removeTimetableEntry: (id, actor) => {
      if (!allowed(actor, 'care.configure')) return FORBIDDEN;
      if (!exists(get().timetable, id)) return NOT_FOUND;
      set({ timetable: get().timetable.filter((e) => e.id !== id), timetableTaskIds: unlinkTasks([id]) });
      return { ok: true, id };
    },

    createMissingTasks: (childId, actor, labels) => {
      const child = childOf(childId);
      if (!child || !allowed(actor, 'care.configure')) return 0;
      return createTasksFor(child, get().timetable.filter((e) => e.childId === childId), actor, labels);
    },

    checkIn: (childId, kind, actor, opts = {}) => {
      if (!allowed(actor, 'care.log')) return FORBIDDEN;
      const child = childOf(childId);
      if (!child) return NOT_FOUND;
      const collectedBy = opts.collectedBy?.trim();
      if (collectedBy && !findAuthorizedPickup(child.pickupAllowList, collectedBy)) return { ok: false, issues: ['notAuthorized'] };
      const at = now();
      const checkin: Checkin = {
        id: newId('ck'), childId, kind, at: at.toISOString(), by: actor.id,
        ...(opts.entryId ? { entryId: opts.entryId } : {}),
        ...(collectedBy ? { collectedBy } : {}),
      };
      set({ checkins: [checkin, ...get().checkins] });
      notifyFamily({
        source: 'careChild', severity: 'info', icon: kind === 'pickedUp' ? '🎒' : '🏫',
        ...alertText(kind, { name: child.name, time: hhmm(at) }),
        ...(collectedBy ? { body: collectedBy } : {}),
        href: `/care-child/${childId}`, fromMemberId: actor.id,
      });
      return { ok: true, id: checkin.id };
    },

    addMeal: (input, actor) => {
      if (!allowed(actor, 'care.log')) return FORBIDDEN;
      const r = parseMeal(input);
      if (!r.ok) return r;
      if (!childOf(r.value.childId)) return NOT_FOUND;
      const meal: Meal = { ...r.value, id: newId('meal') };
      set({ meals: [...get().meals, meal] });
      return { ok: true, id: meal.id };
    },

    removeMeal: (id, actor) => {
      if (!allowed(actor, 'care.log')) return FORBIDDEN;
      if (!exists(get().meals, id)) return NOT_FOUND;
      set({ meals: get().meals.filter((m) => m.id !== id) });
      return { ok: true, id };
    },

    addRoutine: (input, actor) => {
      if (!allowed(actor, 'care.configure')) return FORBIDDEN;
      const r = parseRoutine(input);
      if (!r.ok) return r;
      if (!childOf(r.value.childId)) return NOT_FOUND;
      const routine: Routine = { ...r.value, id: newId('rt') };
      set({ routines: [...get().routines, routine] });
      return { ok: true, id: routine.id };
    },

    removeRoutine: (id, actor) => {
      if (!allowed(actor, 'care.configure')) return FORBIDDEN;
      if (!exists(get().routines, id)) return NOT_FOUND;
      set({ routines: get().routines.filter((r) => r.id !== id) });
      return { ok: true, id };
    },

    logBaby: (childId, entry, actor) => {
      if (!allowed(actor, 'care.log')) return FORBIDDEN;
      const child = childOf(childId);
      if (!child) return NOT_FOUND;
      const r = parseBabyEntry(entry);
      if (!r.ok) return r;
      if (r.value.kind === 'nap' && openNap(get().babyLogs, childId)) return { ok: false, issues: ['napInProgress'] };
      const log = { ...r.value, id: newId('bl'), childId, by: actor.id, at: now().toISOString() } as BabyLog;
      set({ babyLogs: [log, ...get().babyLogs] });
      if (r.value.kind === 'temperature' && r.value.celsius >= FEVER_C) {
        notifyFamily({
          source: 'careChild', severity: 'warning', icon: '🌡️',
          ...alertText('fever', { name: child.name, temp: r.value.celsius.toFixed(1) }),
          href: `/care-child/baby-log?childId=${childId}`, fromMemberId: actor.id,
        });
      }
      return { ok: true, id: log.id };
    },

    endNap: (childId, actor) => {
      if (!allowed(actor, 'care.log')) return FORBIDDEN;
      const nap = openNap(get().babyLogs, childId);
      if (!nap) return NOT_FOUND;
      const endAt = now().toISOString();
      set({ babyLogs: get().babyLogs.map((l) => (l.id === nap.id && l.kind === 'nap' ? { ...l, endAt } : l)) });
      return { ok: true, id: nap.id };
    },

    addSchoolItem: (input, actor) => {
      if (!allowed(actor, 'care.log')) return FORBIDDEN;
      const r = parseSchoolItem(input);
      if (!r.ok) return r;
      if (!childOf(r.value.childId)) return NOT_FOUND;
      const item: SchoolItem = { ...r.value, id: newId('si'), status: 'open' };
      set({ schoolItems: [...get().schoolItems, item] });
      return { ok: true, id: item.id };
    },

    setSchoolItemDone: (id, actor) => {
      if (!allowed(actor, 'care.log')) return FORBIDDEN;
      if (!exists(get().schoolItems, id)) return NOT_FOUND;
      set({ schoolItems: get().schoolItems.map((i) => (i.id === id ? { ...i, status: 'done' } : i)) });
      return { ok: true, id };
    },

    askParent: (id, actor) => {
      if (!allowed(actor, REPORT_TO_PARENTS)) return FORBIDDEN;
      const item = get().schoolItems.find((i) => i.id === id);
      const child = item && childOf(item.childId);
      if (!item || !child) return NOT_FOUND;
      set({ schoolItems: get().schoolItems.map((i) => (i.id === id ? { ...i, status: 'requested' } : i)) });
      notifyFamily({
        source: 'careChild', severity: 'warning', icon: '📝',
        ...alertText('needsParent', { name: child.name }),
        body: item.text, href: `/care-child/${child.id}`, fromMemberId: actor.id,
      });
      return { ok: true, id };
    },

    addAppointment: (input, actor) => {
      if (!allowed(actor, 'care.configure')) return FORBIDDEN;
      const r = parseAppointment(input);
      if (!r.ok) return r;
      if (!childOf(r.value.childId)) return NOT_FOUND;
      const appt: Appointment = { ...r.value, id: newId('ap'), done: false };
      set({ appointments: [...get().appointments, appt] });
      return { ok: true, id: appt.id };
    },

    markAppointmentDone: (id, actor) => {
      if (!allowed(actor, 'care.log')) return FORBIDDEN;
      if (!exists(get().appointments, id)) return NOT_FOUND;
      set({ appointments: get().appointments.map((a) => (a.id === id ? { ...a, done: true } : a)) });
      return { ok: true, id };
    },

    sendDailyNote: (childId, input, actor) => {
      if (!allowed(actor, REPORT_TO_PARENTS)) return FORBIDDEN;
      const child = childOf(childId);
      if (!child) return NOT_FOUND;
      if (!canSendDailyNote(child)) return { ok: false, issues: ['disabled'] };
      const r = parseDailyNote(input);
      if (!r.ok) return r;
      const at = now();
      const note: DailyNote = { ...r.value, id: newId('dn'), childId, dateKey: todayKey(), by: actor.id, at: at.toISOString() };
      set({ dailyNotes: [note, ...get().dailyNotes] });
      notifyFamily({
        source: 'careChild', severity: 'info', icon: '💌',
        ...alertText('dailyNote', { name: child.name }),
        body: note.text, href: `/care-child/${childId}`, fromMemberId: actor.id,
      });
      return { ok: true, id: note.id };
    },

    complete: (key, actor) => {
      if (!allowed(actor, 'care.log')) return FORBIDDEN;
      const k = completionKey(todayKey(), key);
      if (!get().completions.includes(k)) set({ completions: [...get().completions, k].slice(-MAX_COMPLETIONS) });
      return { ok: true, id: k };
    },
  };
});
