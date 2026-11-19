/**
 * Cross-feature contract: create tasks from other features
 * (A3 starter schedule, culture-pack templates, child timetable…).
 * The tasks feature registers the real implementation at startup.
 */
export type TaskRepeat =
  | { readonly kind: 'once'; readonly dateKey: string }
  | { readonly kind: 'daily' }
  | { readonly kind: 'weekdays' }
  | { readonly kind: 'weekly'; readonly daysOfWeek: readonly number[] } // 0 = Sunday
  | { readonly kind: 'monthly'; readonly dayOfMonth: number };

export interface TaskDraft {
  readonly title: string;
  readonly lang: string; // language the title is written in
  readonly icon: string; // emoji
  readonly repeat: TaskRepeat;
  readonly time?: string; // "HH:mm"; omit = anytime that day
  readonly steps?: readonly string[];
  readonly templateId?: string;
  readonly createdBy: string; // member id
  readonly source?: 'manual' | 'starter' | 'culture' | 'careElderly' | 'careChild' | 'carePet';
  readonly urgent?: boolean;
}

type Creator = (draft: TaskDraft) => string | null; // returns task id
let creator: Creator = () => null;

export function registerTaskCreator(fn: Creator): void {
  creator = fn;
}

export function createTask(draft: TaskDraft): string | null {
  return creator(draft);
}

/** Remove a task another feature created (e.g. a deleted care routine or timetable entry). */
type Remover = (taskId: string) => boolean;
let remover: Remover = () => false;

export function registerTaskRemover(fn: Remover): void {
  remover = fn;
}

export function removeTask(taskId: string): boolean {
  return remover(taskId);
}
