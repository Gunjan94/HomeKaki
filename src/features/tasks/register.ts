import { registerTaskCreator, registerTaskRemover, type TaskDraft } from '@/core/contracts/tasks';
import { todayKey } from '@/core/data/clock';
import { useTasks, withoutTask } from './store';

export function createTaskFromDraft(draft: TaskDraft): string | null {
  const res = useTasks.getState().addTask({
    title: draft.title,
    lang: draft.lang,
    icon: draft.icon,
    repeat: draft.repeat,
    startDateKey: draft.repeat.kind === 'once' ? draft.repeat.dateKey : todayKey(),
    time: draft.time,
    steps: draft.steps ?? [],
    templateId: draft.templateId,
    createdBy: draft.createdBy,
    source: draft.source ?? 'manual',
    urgent: draft.urgent ?? false,
  });
  return res.ok ? res.value : null;
}

/** Called once at app start. Register this feature's contract implementations here. */
export function register(): void {
  registerTaskCreator(createTaskFromDraft);
  registerTaskRemover((id) => {
    if (!useTasks.getState().tasks.some((t) => t.id === id)) return false;
    // Contract callers are other features cleaning up tasks they created, not a member acting in the UI.
    useTasks.setState(withoutTask(useTasks.getState(), id));
    return true;
  });
}
