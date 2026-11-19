import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { now, todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { memberName, useCurrentRole, useSession } from '@/core/session/session-store';
import { spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, Chip, EmptyState, ListRow, Row, Screen, SectionHeader } from '@/core/ui';
import { describeRepeat } from '../components/format';
import { StatusPill } from '../components/StatusPill';
import { WeekView } from '../components/WeekView';
import { nextOccurrence, occurrencesOnDate } from '../domain/recurrence';
import { openRequestCount } from '../domain/requests';
import { liveStatus } from '../domain/schedule';
import type { OccurrenceException, Task } from '../domain/types';
import { completionFor, useTasks } from '../store';
import { taskHref } from '../today';

type Tab = 'today' | 'week' | 'all';

/** "All" links to a real occurrence so answers are never recorded for a day the task doesn't happen. */
function linkDate(task: Task, exceptions: readonly OccurrenceException[], today: string): string {
  return nextOccurrence(task, exceptions)?.originalDateKey ?? (task.repeat.kind === 'once' ? task.repeat.dateKey : today);
}

/** Family task hub: live status today (B9), week view with reschedule (B11), all tasks. */
export function TasksScreen() {
  const { t } = useT('tasks');
  const role = useCurrentRole();
  const members = useSession((s) => s.members);
  const tasks = useTasks((s) => s.tasks);
  const exceptions = useTasks((s) => s.exceptions);
  const completions = useTasks((s) => s.completions);
  const requests = useTasks((s) => s.requests);
  const [tab, setTab] = useState<Tab>('today');
  const today = todayKey();
  const todays = useMemo(() => occurrencesOnDate(tasks, today, exceptions), [tasks, today, exceptions]);
  const newRequests = openRequestCount(requests);

  return (
    <Screen testID="tasks-screen">
      <Stack.Screen options={{ title: t('title') }} />
      <Row wrap>
        {can(role, 'tasks.create') ? <Button icon="➕" label={t('new')} onPress={() => router.push('/tasks/new' as never)} testID="tasks-new" /> : null}
        <Button kind="secondary" icon="📨" label={newRequests ? t('requests.titleCount', { count: newRequests }) : t('requests.title')}
          onPress={() => router.push('/tasks/requests' as never)} testID="tasks-requests" />
      </Row>
      <Row wrap>
        {(['today', 'week', 'all'] as const).map((k) => (
          <Chip key={k} label={t(`tabs.${k}`)} selected={tab === k} onPress={() => setTab(k)} testID={`tab-${k}`} />
        ))}
      </Row>

      {tab === 'week' ? <WeekView /> : null}

      {tab === 'today' ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t('liveStatus')} />
          {todays.length === 0 ? <EmptyState icon="☀️" message={t('noneToday')} /> : null}
          <Card>
            {todays.map((o) => {
              const task = tasks.find((x) => x.id === o.taskId);
              if (!task) return null;
              const status = liveStatus(completionFor(completions, o.taskId, o.originalDateKey)?.status, o, now(), today);
              return (
                <ListRow key={o.key} icon={task.icon} title={task.title} subtitle={task.time ?? t('anytime')} right={<StatusPill status={status} />}
                  onPress={() => router.push(taskHref(task.id, o.originalDateKey) as never)} testID={`live-${o.key}`} />
              );
            })}
          </Card>
        </View>
      ) : null}

      {tab === 'all' ? (
        <Card>
          {tasks.length === 0 ? <AppText muted>{t('noTasks')}</AppText> : null}
          {tasks.map((task) => (
            <ListRow key={task.id} icon={task.icon} title={task.title}
              subtitle={[describeRepeat(task.repeat, today, t), task.time ?? t('anytime'), memberName(members, task.createdBy)].join(' · ')}
              onPress={() => router.push(taskHref(task.id, linkDate(task, exceptions, today)) as never)} testID={`all-${task.id}`} />
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}
