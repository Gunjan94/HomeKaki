import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { now, todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, Chip, ListGroup, ListRow, SectionHeader, Sheet } from '@/core/ui';
import { addDays } from '../domain/dates';
import { occurrencesOnDate, weekKeys } from '../domain/recurrence';
import { liveStatus } from '../domain/schedule';
import type { Occurrence } from '../domain/types';
import { completionFor, useTasks } from '../store';
import { taskHref } from '../today';
import { formatDay } from './format';
import { iconFor } from './icons';
import { TaskStatusPill } from './StatusPill';

/**
 * B11 — the next 7 days. Reschedule = "Move" then pick a day in a sheet (a deliberate
 * simplification of drag-and-drop: larger targets, works with screen readers).
 */
export function WeekView() {
  const { t } = useT('tasks');
  const role = useCurrentRole();
  const tasks = useTasks((s) => s.tasks);
  const exceptions = useTasks((s) => s.exceptions);
  const completions = useTasks((s) => s.completions);
  const [moving, setMoving] = useState<Occurrence | null>(null);
  const today = todayKey();
  const days = useMemo(() => weekKeys(today), [today]);
  const byDay = useMemo(() => days.map((d) => ({ dateKey: d, occ: occurrencesOnDate(tasks, d, exceptions) })), [days, tasks, exceptions]);
  const canMove = can(role, 'tasks.create');
  const targets = Array.from({ length: 14 }, (_, i) => addDays(today, i));
  const movingTitle = moving ? tasks.find((x) => x.id === moving.taskId)?.title : undefined;

  const move = (o: Occurrence, to: string) => {
    useTasks.getState().reschedule(o.taskId, o.originalDateKey, to);
    setMoving(null);
  };

  return (
    <View style={styles.wrap} testID="week-view">
      {byDay.map(({ dateKey, occ }) => (
        <View key={dateKey} style={styles.day}>
          <SectionHeader title={formatDay(dateKey, today, t)} icon="calendar" count={occ.length || undefined} />
          {occ.length === 0 ? (
            <Card>
              <AppText variant="subhead" muted>{t('week.free')}</AppText>
            </Card>
          ) : (
            <ListGroup>
              {occ.map((o) => {
                const task = tasks.find((x) => x.id === o.taskId);
                if (!task) return null;
                const status = liveStatus(completionFor(completions, o.taskId, o.originalDateKey)?.status, o, now(), today);
                return (
                  <ListRow
                    key={o.key}
                    icon={iconFor(task.icon)}
                    tone={task.urgent ? 'danger' : 'teal'}
                    title={task.title}
                    subtitle={[task.time ?? t('anytime'), o.moved ? t('week.movedFrom', { date: formatDay(o.originalDateKey, today, t) }) : ''].filter(Boolean).join(' · ')}
                    right={
                      <View style={styles.right}>
                        <TaskStatusPill status={status} />
                        {canMove ? (
                          <Button iconOnly size="sm" kind="ghost" icon="swap" label={t('week.move')} onPress={() => setMoving(o)} testID={`move-${o.key}`} />
                        ) : null}
                      </View>
                    }
                    onPress={() => router.push(taskHref(o.taskId, o.originalDateKey) as never)}
                    testID={`week-${o.key}`}
                  />
                );
              })}
            </ListGroup>
          )}
        </View>
      ))}
      {moving ? (
        <Sheet visible onClose={() => setMoving(null)} title={t('week.moveTo')} subtitle={movingTitle} icon="swap" testID="move-sheet">
          <View style={styles.targets}>
            {targets.map((d) => (
              <Chip key={d} size="lg" label={formatDay(d, today, t)} selected={d === moving.dateKey} onPress={() => move(moving, d)} testID={`moveto-${moving.key}-${d}`} />
            ))}
          </View>
        </Sheet>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg },
  day: { gap: spacing.sm },
  right: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  targets: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
