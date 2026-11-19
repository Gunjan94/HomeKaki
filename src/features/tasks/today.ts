import { router } from 'expo-router';
import { useEffect, useMemo } from 'react';

import { isHelperOff } from '@/core/contracts/rest';
import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { memberName, useCurrentRole, useSession } from '@/core/session/session-store';
import type { Member, Role } from '@/core/session/types';
import type { TodayItem, TodayStatus } from '@/core/today/types';
import { occurrencesOnDate } from './domain/recurrence';
import { visibleOnDay } from './domain/schedule';
import type { Completion, ResponseStatus } from './domain/types';
import { completionFor, useTasks, type TasksData } from './store';

const NUDGE_INTERVAL_MS = 60_000;

export function todayStatus(s: ResponseStatus | undefined): TodayStatus {
  if (!s) return 'todo';
  if (s === 'done' || s === 'cantDo') return s;
  return 'needHelp';
}

export function taskHref(taskId: string, dateKey: string): string {
  return `/tasks/${taskId}?date=${dateKey}`;
}

interface BuildArgs {
  readonly data: Pick<TasksData, 'tasks' | 'exceptions' | 'completions' | 'stepChecks'>;
  readonly dateKey: string;
  readonly helperOff: boolean;
  readonly role: Role;
  readonly memberId: string | null;
  readonly members: readonly Member[];
  readonly stepsLabel: (done: number, total: number) => string;
  readonly onComplete: (taskId: string, originalDateKey: string, memberId: string) => void;
  readonly onNeedsProof: (href: string) => void;
}

/** Today's task occurrences as Today items (B1, B12: only urgent ones on the helper's day off). */
export function buildTodayItems(a: BuildArgs): readonly TodayItem[] {
  const items = occurrencesOnDate(a.data.tasks, a.dateKey, a.data.exceptions).flatMap((o): TodayItem[] => {
    const task = a.data.tasks.find((t) => t.id === o.taskId);
    if (!task) return [];
    const completion: Completion | undefined = completionFor(a.data.completions, task.id, o.originalDateKey);
    const status = todayStatus(completion?.status);
    const href = taskHref(task.id, o.originalDateKey);
    const checked = a.data.stepChecks[o.key]?.length ?? 0;
    const memberId = a.memberId;
    const canComplete = !!memberId && can(a.role, 'tasks.complete');
    return [
      {
        id: `task:${o.key}`,
        source: 'tasks',
        icon: task.icon,
        title: task.title,
        titleLang: task.lang,
        subtitle: task.steps.length > 0 ? a.stepsLabel(checked, task.steps.length) : undefined,
        time: task.time,
        status,
        requestedBy: memberName(a.members, task.createdBy),
        urgent: task.urgent,
        href,
        onComplete: canComplete
          ? () => (task.proofRequired ? a.onNeedsProof(href) : a.onComplete(task.id, o.originalDateKey, memberId))
          : undefined,
      },
    ];
  });
  return visibleOnDay(items, a.helperOff);
}

/** Items this feature contributes to the Today screen. Owned by this feature. */
export function useTodayItems(): readonly TodayItem[] {
  const { t } = useT('tasks');
  const tasks = useTasks((s) => s.tasks);
  const exceptions = useTasks((s) => s.exceptions);
  const completions = useTasks((s) => s.completions);
  const stepChecks = useTasks((s) => s.stepChecks);
  const members = useSession((s) => s.members);
  const memberId = useSession((s) => s.currentMemberId);
  // Subscribe so a rest-day change re-renders; the rest checker itself reads the household.
  useSession((s) => s.household?.restDayOfWeek);
  const role = useCurrentRole();
  const dateKey = todayKey();
  const helperOff = isHelperOff(dateKey);

  useEffect(() => {
    const run = () => useTasks.getState().runNudges();
    run();
    const id = setInterval(run, NUDGE_INTERVAL_MS);
    return () => clearInterval(id);
  }, []);

  return useMemo(
    () =>
      buildTodayItems({
        data: { tasks, exceptions, completions, stepChecks },
        dateKey,
        helperOff,
        role,
        memberId,
        members,
        stepsLabel: (done, total) => t('steps.progress', { done, total }),
        onComplete: (taskId, d, by) => void useTasks.getState().respond(taskId, d, by, { status: 'done' }),
        onNeedsProof: (href) => router.push(href as never),
      }),
    [tasks, exceptions, completions, stepChecks, dateKey, helperOff, role, memberId, members, t],
  );
}
