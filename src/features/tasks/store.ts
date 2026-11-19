import { notifyFamily } from '@/core/alerts/store';
import { requestTopUp } from '@/core/contracts/petty-cash';
import { isHelperOff } from '@/core/contracts/rest';
import { addToShopping } from '@/core/contracts/shopping';
import { now, todayKey } from '@/core/data/clock';
import { newId } from '@/core/data/ids';
import { createPersistedStore } from '@/core/data/persisted-store';
import { i18n } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { seedTasksData } from './demo-seed';
import { occurrencesOnDate, rescheduleOccurrence, skipOccurrence } from './domain/recurrence';
import { addsToShopping, canAdvance, REQUEST_ICONS } from './domain/requests';
import { shouldNudge } from './domain/schedule';
import {
  occurrenceKey,
  type Completion,
  type HelperRequest,
  type OccurrenceException,
  type RequestResolutionKind,
  type RequestStatus,
  type Task,
  type TaskComment,
} from './domain/types';
import {
  commentSchema,
  firstError,
  requestInputSchema,
  responseSchema,
  taskInputSchema,
  type RequestInput,
  type ResponseInput,
  type TaskInput,
  type ValidTaskInput,
} from './domain/validation';

export interface TasksData {
  readonly tasks: readonly Task[];
  readonly exceptions: readonly OccurrenceException[];
  readonly completions: readonly Completion[];
  /** Checked step ids per occurrence key (B4). */
  readonly stepChecks: Readonly<Record<string, readonly string[]>>;
  readonly comments: readonly TaskComment[];
  readonly requests: readonly HelperRequest[];
  /** Occurrence keys already nudged (B9: at most one nudge each). */
  readonly nudged: readonly string[];
}

export type Result<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: string };

export interface TasksActions {
  addTask: (input: TaskInput) => Result<string>;
  updateTask: (id: string, input: TaskInput) => Result<string>;
  deleteTask: (id: string) => void;
  respond: (taskId: string, originalDateKey: string, memberId: string, input: ResponseInput) => Result<Completion>;
  undoResponse: (taskId: string, originalDateKey: string) => void;
  toggleStep: (taskId: string, originalDateKey: string, stepId: string) => void;
  addComment: (taskId: string, memberId: string, text: string, lang: string) => Result<string>;
  reschedule: (taskId: string, originalDateKey: string, toDateKey: string) => boolean;
  skip: (taskId: string, originalDateKey: string) => boolean;
  addRequest: (memberId: string, input: RequestInput) => Result<string>;
  markSeen: (ids: readonly string[]) => void;
  setRequestStatus: (id: string, status: RequestStatus) => boolean;
  resolveRequest: (id: string, kind: RequestResolutionKind, memberId: string) => Result<string | null>;
  runNudges: () => number;
}

const tt = (key: string, opts?: Record<string, unknown>) => i18n.t(`tasks:${key}`, opts ?? {});

function toTask(v: ValidTaskInput, id: string, createdAt: string, prevSteps: Task['steps'] = []): Task {
  const steps = v.steps.map((text, i) => ({ id: prevSteps.find((s) => s.text === text)?.id ?? `s${i}_${newId('st').slice(-6)}`, text }));
  return {
    id,
    title: v.title,
    lang: v.lang,
    icon: v.icon,
    repeat: v.repeat,
    startDateKey: v.startDateKey,
    durationMin: v.durationMin,
    steps,
    proofRequired: v.proofRequired,
    createdBy: v.createdBy,
    createdAt,
    urgent: v.urgent,
    source: v.source,
    ...(v.time ? { time: v.time } : {}),
    ...(v.photoUri ? { photoUri: v.photoUri } : {}),
    ...(v.assigneeId ? { assigneeId: v.assigneeId } : {}),
    ...(v.templateId ? { templateId: v.templateId } : {}),
  };
}

const ALERT: Partial<Record<Completion['status'], { icon: string; severity: 'warning' | 'info'; key: string }>> = {
  cantDo: { icon: '✋', severity: 'warning', key: 'alerts.cantDo' },
  needHelp: { icon: '🙋', severity: 'warning', key: 'alerts.needHelp' },
  needItem: { icon: '🛒', severity: 'info', key: 'alerts.needItem' },
};

export const useTasks = createPersistedStore<TasksData, TasksActions>('tasks', seedTasksData, (set, get) => ({
  addTask: (input) => {
    const parsed = taskInputSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
    const task = toTask(parsed.data, newId('task'), now().toISOString());
    set({ tasks: [...get().tasks, task] });
    return { ok: true, value: task.id };
  },
  updateTask: (id, input) => {
    const existing = get().tasks.find((t) => t.id === id);
    if (!existing) return { ok: false, error: 'notFound' };
    const parsed = taskInputSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
    const next = toTask({ ...parsed.data, createdBy: existing.createdBy }, id, existing.createdAt, existing.steps);
    set({ tasks: get().tasks.map((t) => (t.id === id ? next : t)) });
    return { ok: true, value: id };
  },
  deleteTask: (id) =>
    set({
      tasks: get().tasks.filter((t) => t.id !== id),
      exceptions: get().exceptions.filter((e) => e.taskId !== id),
      completions: get().completions.filter((c) => c.taskId !== id),
      comments: get().comments.filter((c) => c.taskId !== id),
    }),
  respond: (taskId, originalDateKey, memberId, input) => {
    const task = get().tasks.find((t) => t.id === taskId);
    if (!task) return { ok: false, error: 'notFound' };
    const parsed = responseSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
    const r = parsed.data;
    if (r.status === 'done' && task.proofRequired && !r.proofUri) return { ok: false, error: 'proofRequired' };
    const key = occurrenceKey(taskId, originalDateKey);
    const completion: Completion = {
      occurrenceKey: key,
      taskId,
      dateKey: originalDateKey,
      status: r.status,
      by: memberId,
      at: now().toISOString(),
      ...(r.reason ? { reason: r.reason, reasonLang: r.reasonLang ?? task.lang } : {}),
      ...(r.itemName ? { itemName: r.itemName } : {}),
      ...(r.proofUri ? { proofUri: r.proofUri } : {}),
    };
    set({ completions: [...get().completions.filter((c) => c.occurrenceKey !== key), completion] });
    if (r.status === 'needItem' && r.itemName) {
      addToShopping({ name: r.itemName, lang: r.reasonLang ?? task.lang, requestedBy: memberId, source: 'request' });
    }
    const a = ALERT[r.status];
    if (a) {
      const detail = r.itemName ?? r.reason;
      notifyFamily({
        source: 'tasks',
        severity: a.severity,
        icon: a.icon,
        title: task.title,
        titleLang: task.lang,
        body: detail ? `${tt(a.key)}: ${detail}` : tt(a.key),
        href: `/tasks/${taskId}?date=${originalDateKey}`,
        fromMemberId: memberId,
      });
    }
    return { ok: true, value: completion };
  },
  undoResponse: (taskId, originalDateKey) => {
    const key = occurrenceKey(taskId, originalDateKey);
    set({ completions: get().completions.filter((c) => c.occurrenceKey !== key) });
  },
  toggleStep: (taskId, originalDateKey, stepId) => {
    const key = occurrenceKey(taskId, originalDateKey);
    const current = get().stepChecks[key] ?? [];
    const next = current.includes(stepId) ? current.filter((s) => s !== stepId) : [...current, stepId];
    set({ stepChecks: { ...get().stepChecks, [key]: next } });
  },
  addComment: (taskId, memberId, text, lang) => {
    if (!get().tasks.some((t) => t.id === taskId)) return { ok: false, error: 'notFound' };
    const parsed = commentSchema.safeParse({ text, lang });
    if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
    const comment: TaskComment = { id: newId('tc'), taskId, by: memberId, at: now().toISOString(), ...parsed.data };
    set({ comments: [...get().comments, comment] });
    return { ok: true, value: comment.id };
  },
  reschedule: (taskId, originalDateKey, toDateKey) => {
    const task = get().tasks.find((t) => t.id === taskId);
    const next = task ? rescheduleOccurrence(task, get().exceptions, originalDateKey, toDateKey) : null;
    if (!next) return false;
    set({ exceptions: next });
    return true;
  },
  skip: (taskId, originalDateKey) => {
    const task = get().tasks.find((t) => t.id === taskId);
    const next = task ? skipOccurrence(task, get().exceptions, originalDateKey) : null;
    if (!next) return false;
    set({ exceptions: next });
    return true;
  },
  addRequest: (memberId, input) => {
    const parsed = requestInputSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
    const v = parsed.data;
    const at = now().toISOString();
    const shoppingId = addsToShopping(v.kind)
      ? addToShopping({ name: v.text, lang: v.lang, requestedBy: memberId, source: 'request' })
      : null;
    const request: HelperRequest = {
      id: newId('rq'),
      kind: v.kind,
      text: v.text,
      lang: v.lang,
      createdBy: memberId,
      createdAt: at,
      updatedAt: at,
      status: 'new',
      resolutions: shoppingId ? [{ kind: 'shopping', refId: shoppingId }] : [],
      ...(v.amountCents !== undefined ? { amountCents: v.amountCents } : {}),
    };
    set({ requests: [request, ...get().requests] });
    notifyFamily({
      source: 'requests',
      severity: 'info',
      icon: REQUEST_ICONS[v.kind],
      title: v.text,
      titleLang: v.lang,
      body: tt(`requests.kinds.${v.kind}`),
      href: '/tasks/requests',
      fromMemberId: memberId,
    });
    return { ok: true, value: request.id };
  },
  markSeen: (ids) => {
    if (!get().requests.some((r) => ids.includes(r.id) && r.status === 'new')) return;
    const at = now().toISOString();
    set({ requests: get().requests.map((r) => (ids.includes(r.id) && r.status === 'new' ? { ...r, status: 'seen', updatedAt: at } : r)) });
  },
  setRequestStatus: (id, status) => {
    const r = get().requests.find((x) => x.id === id);
    if (!r || !canAdvance(r.status, status)) return false;
    const at = now().toISOString();
    set({ requests: get().requests.map((x) => (x.id === id ? { ...x, status, updatedAt: at } : x)) });
    return true;
  },
  resolveRequest: (id, kind, memberId) => {
    const r = get().requests.find((x) => x.id === id);
    if (!r) return { ok: false, error: 'notFound' };
    if (r.status === 'done') return { ok: false, error: 'alreadyDone' };
    let refId: string | null = null;
    if (kind === 'task') {
      const res = get().addTask({
        title: r.text,
        lang: r.lang,
        icon: REQUEST_ICONS[r.kind],
        repeat: { kind: 'once', dateKey: todayKey() },
        startDateKey: todayKey(),
        createdBy: memberId,
      });
      refId = res.ok ? res.value : null;
    } else if (kind === 'shopping') {
      refId = addToShopping({ name: r.text, lang: r.lang, requestedBy: r.createdBy, source: 'request' });
    } else {
      if (r.amountCents === undefined) return { ok: false, error: 'amountRequired' };
      refId = requestTopUp({ amountCents: r.amountCents, reason: r.text, lang: r.lang, requestedBy: r.createdBy });
    }
    const status: RequestStatus = canAdvance(r.status, 'approved') ? 'approved' : r.status;
    set({
      requests: get().requests.map((x) =>
        x.id === id ? { ...x, status, updatedAt: now().toISOString(), resolutions: [...x.resolutions, { kind, refId }] } : x,
      ),
    });
    return { ok: true, value: refId };
  },
  runNudges: () => {
    const day = todayKey();
    const { tasks, exceptions, completions, nudged } = get();
    const ctx = { now: now(), todayKey: day, helperOff: isHelperOff(day), quietHours: useSession.getState().household?.quietHours };
    const answered = new Set(completions.map((c) => c.occurrenceKey));
    const due = occurrencesOnDate(tasks, day, exceptions).filter((o) => {
      const task = tasks.find((t) => t.id === o.taskId);
      return !!task && shouldNudge(
        { dateKey: o.dateKey, time: o.time, urgent: task.urgent, responded: answered.has(o.key), alreadyNudged: nudged.includes(o.key) },
        ctx,
      );
    });
    if (due.length === 0) return 0;
    set({ nudged: [...nudged, ...due.map((o) => o.key)] });
    for (const o of due) {
      const task = tasks.find((t) => t.id === o.taskId);
      if (!task) continue;
      notifyFamily({
        source: 'tasks',
        severity: 'info',
        icon: '⏰',
        title: task.title,
        titleLang: task.lang,
        body: tt('alerts.notStarted', { time: o.time }),
        href: `/tasks/${task.id}?date=${o.originalDateKey}`,
      });
    }
    return due.length;
  },
}));

export function completionFor(completions: readonly Completion[], taskId: string, originalDateKey: string): Completion | undefined {
  const key = occurrenceKey(taskId, originalDateKey);
  return completions.find((c) => c.occurrenceKey === key);
}
