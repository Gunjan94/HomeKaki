import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { Button, EmptyState, Screen } from '@/core/ui';
import type { TaskTemplate } from '../domain/templates';
import { TaskForm, type TaskFormValues } from '../components/TaskForm';
import { TemplatePicker } from '../components/TemplatePicker';
import { useTasks } from '../store';

/** Pick from the template library or start a custom task; also edits an existing task (`?id=`). */
export function NewTaskScreen() {
  const { t } = useT('tasks');
  const role = useCurrentRole();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const task = useTasks((s) => s.tasks.find((x) => x.id === id));
  const [values, setValues] = useState<TaskFormValues | null>(null);

  const fromTemplate = (tpl: TaskTemplate) =>
    setValues({ title: t(tpl.nameKey), icon: tpl.icon, steps: (tpl.defaultSteps ?? []).map((k) => t(k)), templateId: tpl.id });
  const initial: TaskFormValues | null = task
    ? { title: task.title, icon: task.icon, steps: task.steps.map((s) => s.text), templateId: task.templateId, task }
    : values;
  const title = task ? t('form.editTitle') : t('form.newTitle');

  if (!can(role, 'tasks.create')) {
    return (
      <Screen testID="new-task-screen">
        <Stack.Screen options={{ title }} />
        <EmptyState icon="🔒" message={t('noPermission')} />
      </Screen>
    );
  }
  return (
    <Screen testID="new-task-screen">
      <Stack.Screen options={{ title }} />
      {initial ? (
        <TaskForm key={initial.templateId ?? initial.task?.id ?? 'custom'} initial={initial} onSaved={(saved) => router.replace(`/tasks/${saved}` as never)} />
      ) : (
        <>
          <Button kind="secondary" icon="✍️" label={t('form.custom')} onPress={() => setValues({ title: '', icon: '📝', steps: [] })} testID="custom-task" />
          <TemplatePicker onPick={fromTemplate} />
        </>
      )}
    </Screen>
  );
}

