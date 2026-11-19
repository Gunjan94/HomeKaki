import type { TaskDraft } from '@/core/contracts/tasks';
import type { CareRoutine, RoutineDone, RoutineKind } from './types';

export interface RoutineTemplate {
  readonly icon: string;
  readonly defaultTime: string;
  /** i18n keys under careElderly:routines.steps.<kind>.* */
  readonly stepKeys: readonly string[];
}

export const ROUTINE_TEMPLATES: Readonly<Record<RoutineKind, RoutineTemplate>> = {
  bathing: { icon: '🛁', defaultTime: '10:00', stepKeys: ['mat', 'water', 'seat', 'dry'] },
  toileting: { icon: '🚻', defaultTime: '07:00', stepKeys: ['walk', 'rail', 'wash'] },
  walk: { icon: '🚶', defaultTime: '17:00', stepKeys: ['shoes', 'aid', 'slow', 'water'] },
  physio: { icon: '🧘', defaultTime: '15:00', stepKeys: ['photo', 'reps', 'stop'] },
};

export function routineToTaskDraft(
  routine: CareRoutine,
  text: { title: string; lang: string; steps: readonly string[]; createdBy: string },
): TaskDraft {
  return {
    title: text.title,
    lang: text.lang,
    icon: ROUTINE_TEMPLATES[routine.kind].icon,
    repeat: { kind: 'daily' },
    time: routine.time,
    steps: routine.note ? [...text.steps, routine.note] : [...text.steps],
    templateId: `careElderly.${routine.kind}`,
    createdBy: text.createdBy,
    source: 'careElderly',
  };
}

export function isRoutineDone(done: readonly RoutineDone[], routineId: string, dateKey: string): boolean {
  return done.some((d) => d.routineId === routineId && d.dateKey === dateKey);
}
