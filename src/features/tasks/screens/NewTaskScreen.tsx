import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { Card, EmptyState, ListGroup, ListRow, Screen } from '@/core/ui';
import { goBack } from '../components/nav';
import { TaskForm, type TaskFormValues } from '../components/TaskForm';
import { TemplatePicker } from '../components/TemplatePicker';
import type { TaskTemplate } from '../domain/templates';
import { useTasks } from '../store';

const HIDE_HEADER = { headerShown: false } as const;

/** Pick from the template library or start a custom task; also edits an existing task (`?id=`). */
export function NewTaskScreen() {
  const { t } = useT('tasks');
  const role = useCurrentRole();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const task = useTasks((s) => s.tasks.find((x) => x.id === id));
  const [values, setValues] = useState<TaskFormValues | null>(null);
  const cancel = () => goBack('/plan');

  const fromTemplate = (tpl: TaskTemplate) =>
    setValues({ title: t(tpl.nameKey), icon: tpl.icon, steps: (tpl.defaultSteps ?? []).map((k) => t(k)), templateId: tpl.id });
  const initial: TaskFormValues | null = task
    ? { title: task.title, icon: task.icon, steps: task.steps.map((s) => s.text), templateId: task.templateId, task }
    : values;
  const title = task ? t('form.editTitle') : t('form.newTitle');

  if (!can(role, 'tasks.create')) {
    return (
      <Screen testID="new-task-screen" title={title} back onBack={cancel}>
        <Stack.Screen options={HIDE_HEADER} />
        <Card padded={false}>
          <EmptyState icon="lock" tone="sand" message={t('noPermission')} />
        </Card>
      </Screen>
    );
  }
  if (initial) {
    return (
      <>
        <Stack.Screen options={HIDE_HEADER} />
        <TaskForm
          key={initial.templateId ?? initial.task?.id ?? 'custom'}
          initial={initial}
          title={title}
          back={task ? t('common:actions.cancel') : t('common:actions.back')}
          onBack={task ? cancel : () => setValues(null)}
          onSaved={(saved) => router.replace(`/tasks/${saved}` as never)}
        />
      </>
    );
  }
  return (
    <Screen testID="new-task-screen" title={title} subtitle={t('form.pickSub')} back={t('common:actions.cancel')} onBack={cancel}>
      <Stack.Screen options={HIDE_HEADER} />
      <ListGroup>
        <ListRow icon="pencil" tone="coral" title={t('form.custom')} onPress={() => setValues({ title: '', icon: 'note', steps: [] })} testID="custom-task" />
      </ListGroup>
      <TemplatePicker onPick={fromTemplate} />
    </Screen>
  );
}
