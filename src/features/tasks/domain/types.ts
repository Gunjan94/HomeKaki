import type { TaskRepeat } from '@/core/contracts/tasks';

export type { TaskRepeat };

export type TaskSource = 'manual' | 'starter' | 'culture' | 'careElderly' | 'careChild' | 'carePet';

export interface TaskStep {
  readonly id: string;
  readonly text: string;
}

export interface Task {
  readonly id: string;
  readonly title: string;
  readonly lang: string;
  readonly icon: string;
  readonly repeat: TaskRepeat;
  /** First date the task can occur on (YYYY-MM-DD). */
  readonly startDateKey: string;
  readonly time?: string;
  readonly durationMin: number;
  readonly steps: readonly TaskStep[];
  readonly photoUri?: string;
  readonly proofRequired: boolean;
  readonly assigneeId?: string;
  readonly createdBy: string;
  readonly createdAt: string;
  readonly urgent: boolean;
  readonly templateId?: string;
  readonly source: TaskSource;
}

/** A single dated instance of a task. Identity is task + original date, so moves keep their history. */
export interface Occurrence {
  readonly key: string;
  readonly taskId: string;
  readonly originalDateKey: string;
  readonly dateKey: string;
  readonly time?: string;
  readonly moved: boolean;
}

export type OccurrenceException =
  | { readonly taskId: string; readonly originalDateKey: string; readonly kind: 'skip' }
  | { readonly taskId: string; readonly originalDateKey: string; readonly kind: 'move'; readonly toDateKey: string };

export type ResponseStatus = 'done' | 'cantDo' | 'needHelp' | 'needItem';

export interface Completion {
  readonly occurrenceKey: string;
  readonly taskId: string;
  readonly dateKey: string;
  readonly status: ResponseStatus;
  readonly reason?: string;
  readonly reasonLang?: string;
  readonly itemName?: string;
  readonly proofUri?: string;
  readonly by: string;
  readonly at: string;
}

export interface TaskComment {
  readonly id: string;
  readonly taskId: string;
  readonly text: string;
  readonly lang: string;
  readonly by: string;
  readonly at: string;
}

export type RequestKind = 'groceries' | 'itemLow' | 'needMoney' | 'applianceBroken' | 'question';
export type RequestStatus = 'new' | 'seen' | 'approved' | 'done';
export type RequestResolutionKind = 'task' | 'shopping' | 'topUp';

export interface HelperRequest {
  readonly id: string;
  readonly kind: RequestKind;
  readonly text: string;
  readonly lang: string;
  readonly amountCents?: number;
  readonly createdBy: string;
  readonly createdAt: string;
  readonly status: RequestStatus;
  readonly updatedAt: string;
  readonly resolutions: readonly { readonly kind: RequestResolutionKind; readonly refId: string | null }[];
}

export function occurrenceKey(taskId: string, originalDateKey: string): string {
  return `${taskId}@${originalDateKey}`;
}
