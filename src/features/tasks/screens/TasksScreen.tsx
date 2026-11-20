import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { now, todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { JourneyTarget } from '@/core/journey/JourneyTarget';
import { can } from '@/core/session/permissions';
import { memberName, useCurrentMember, useCurrentRole, useSession } from '@/core/session/session-store';
import { colors, elevation, radius, ramp, spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, EmptyState, ListGroup, ListRow, Screen, SectionHeader, SegmentedControl } from '@/core/ui';
import { describeRepeat, formatDay, monthYear } from '../components/format';
import { iconFor } from '../components/icons';
import { goBack } from '../components/nav';
import { TaskStatusPill } from '../components/StatusPill';
import { WeekView } from '../components/WeekView';
import { dayOfWeek } from '../domain/dates';
import { nextOccurrence, occurrencesOnDate, weekKeys } from '../domain/recurrence';
import { openRequestCount } from '../domain/requests';
import { liveStatus } from '../domain/schedule';
import type { OccurrenceException, Task } from '../domain/types';
import { completionFor, useTasks } from '../store';
import { taskHref } from '../today';

type Tab = 'today' | 'week' | 'all';
const HIDE_HEADER = { headerShown: false } as const;

/** "All" links to a real occurrence so answers are never recorded for a day the task doesn't happen. */
function linkDate(task: Task, exceptions: readonly OccurrenceException[], today: string): string {
  return nextOccurrence(task, exceptions)?.originalDateKey ?? (task.repeat.kind === 'once' ? task.repeat.dateKey : today);
}

/** Plan tab: live status by day (B9), week view with reschedule (B11), the task library, festivals. */
export function TasksScreen({ back }: { readonly back?: boolean } = {}) {
  const { t } = useT('tasks');
  const role = useCurrentRole();
  const me = useCurrentMember();
  const members = useSession((s) => s.members);
  const tasks = useTasks((s) => s.tasks);
  const exceptions = useTasks((s) => s.exceptions);
  const completions = useTasks((s) => s.completions);
  const requests = useTasks((s) => s.requests);
  const [tab, setTab] = useState<Tab>('today');
  const today = todayKey();
  const [day, setDay] = useState(today);
  const days = useMemo(() => weekKeys(today), [today]);
  const onDay = useMemo(
    () => [...occurrencesOnDate(tasks, day, exceptions)].sort((a, b) => (a.time ?? '99:99').localeCompare(b.time ?? '99:99')),
    [tasks, day, exceptions],
  );
  const busy = useMemo(() => new Set(days.filter((d) => occurrencesOnDate(tasks, d, exceptions).length > 0)), [days, tasks, exceptions]);
  const newRequests = openRequestCount(requests);
  const canCreate = can(role, 'tasks.create');

  return (
    <Screen
      testID="tasks-screen"
      title={t('common:tabs.plan')}
      subtitle={monthYear(now(), me?.language ?? 'en')}
      back={back}
      onBack={() => goBack('/plan')}
      headerRight={canCreate ? (
        <JourneyTarget id="tasks.plan.new" radius={radius.pill}>
          <Button iconOnly size="sm" icon="plus" label={t('new')} onPress={() => router.push('/tasks/new' as never)} testID="tasks-new" />
        </JourneyTarget>
      ) : undefined}
    >
      <Stack.Screen options={HIDE_HEADER} />
      <View style={styles.strip} accessibilityRole="tablist">
        {days.map((d) => {
          const on = d === day && tab === 'today';
          return (
            <Pressable
              key={d}
              onPress={() => {
                setDay(d);
                setTab('today');
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={formatDay(d, today, t)}
              style={[styles.day, on && styles.dayOn]}
              testID={`strip-${d}`}
            >
              <AppText variant="caption" weight="semibold" color={on ? colors.onPrimary : colors.textMuted}>{t(`days.${dayOfWeek(d)}`)}</AppText>
              <AppText variant="headline" weight="bold" tabular color={on ? colors.onPrimary : colors.text}>{Number(d.slice(8))}</AppText>
              <View style={[styles.dot, busy.has(d) && { backgroundColor: on ? colors.onPrimary : ramp.teal[400] }]} />
            </Pressable>
          );
        })}
      </View>

      <SegmentedControl<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'today', label: formatDay(day, today, t), testID: 'tab-today' },
          { value: 'week', label: t('tabs.week'), testID: 'tab-week' },
          { value: 'all', label: t('plan.library'), testID: 'tab-all' },
        ]}
      />

      {tab === 'today' ? (
        onDay.length === 0 ? (
          <Card padded={false}>
            <EmptyState icon="calendar" tone="teal" message={t('noneToday')} actionLabel={canCreate ? t('new') : undefined} onAction={canCreate ? () => router.push('/tasks/new' as never) : undefined} />
          </Card>
        ) : (
          <ListGroup testID="live-list">
            {onDay.map((o) => {
              const task = tasks.find((x) => x.id === o.taskId);
              if (!task) return null;
              const status = liveStatus(completionFor(completions, o.taskId, o.originalDateKey)?.status, o, now(), today);
              return (
                <ListRow
                  key={o.key}
                  icon={iconFor(task.icon)}
                  tone={task.urgent ? 'danger' : 'teal'}
                  title={task.title}
                  subtitle={[task.time ?? t('anytime'), task.assigneeId ? memberName(members, task.assigneeId) : ''].filter(Boolean).join(' · ')}
                  right={<TaskStatusPill status={status} />}
                  onPress={() => router.push(taskHref(task.id, o.originalDateKey) as never)}
                  testID={`live-${o.key}`}
                />
              );
            })}
          </ListGroup>
        )
      ) : null}

      {tab === 'week' ? <WeekView /> : null}

      {tab === 'all' ? (
        tasks.length === 0 ? (
          <Card padded={false}>
            <EmptyState icon="list" tone="teal" message={t('noTasks')} />
          </Card>
        ) : (
          <ListGroup>
            {tasks.map((task) => (
              <ListRow
                key={task.id}
                icon={iconFor(task.icon)}
                tone="teal"
                title={task.title}
                subtitle={[describeRepeat(task.repeat, today, t), task.time ?? t('anytime')].join(' · ')}
                onPress={() => router.push(taskHref(task.id, linkDate(task, exceptions, today)) as never)}
                testID={`all-${task.id}`}
              />
            ))}
          </ListGroup>
        )
      ) : null}

      <ListGroup>
        <ListRow
          icon="ask"
          tone="coral"
          title={t('requests.title')}
          value={newRequests ? t('requests.newCount', { count: newRequests }) : undefined}
          onPress={() => router.push('/tasks/requests' as never)}
          testID="tasks-requests"
        />
      </ListGroup>

      <View style={styles.section}>
        <SectionHeader title={t('plan.festivals')} icon="gift" />
        <JourneyTarget id="tasks.plan.culture">
          <ListGroup>
            <ListRow
              icon="sparkle"
              tone="coral"
              title={t('plan.festivalsTitle')}
              subtitle={t('plan.festivalsBody')}
              onPress={() => router.push('/culture' as never)}
              testID="plan-culture"
            />
          </ListGroup>
        </JourneyTarget>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', gap: 6 },
  day: {
    flex: 1, minHeight: 64, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 2,
    backgroundColor: colors.surface, ...elevation[1],
  },
  dayOn: { backgroundColor: colors.primary, ...elevation[2] },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: 'transparent' },
  section: { gap: spacing.sm },
});
