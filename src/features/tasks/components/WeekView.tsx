import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { now, todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, Chip, ListRow, Row, SectionHeader } from '@/core/ui';
import { addDays } from '../domain/dates';
import { occurrencesOnDate, weekKeys } from '../domain/recurrence';
import { liveStatus } from '../domain/schedule';
import type { Occurrence } from '../domain/types';
import { completionFor, useTasks } from '../store';
import { taskHref } from '../today';
import { formatDay } from './format';
import { StatusPill } from './StatusPill';

/**
 * B11 — the next 7 days. Reschedule = "Move" then tap a day button (a deliberate
 * simplification of drag-and-drop: larger targets, works with screen readers).
 */
export function WeekView() {
  const { t } = useT('tasks');
  const role = useCurrentRole();
  const tasks = useTasks((s) => s.tasks);
  const exceptions = useTasks((s) => s.exceptions);
  const completions = useTasks((s) => s.completions);
  const [moving, setMoving] = useState<string | null>(null);
  const today = todayKey();
  const days = useMemo(() => weekKeys(today), [today]);
  const byDay = useMemo(() => days.map((d) => ({ dateKey: d, occ: occurrencesOnDate(tasks, d, exceptions) })), [days, tasks, exceptions]);
  const canMove = can(role, 'tasks.create');
  const targets = Array.from({ length: 14 }, (_, i) => addDays(today, i));

  const move = (o: Occurrence, to: string) => {
    useTasks.getState().reschedule(o.taskId, o.originalDateKey, to);
    setMoving(null);
  };

  return (
    <View style={{ gap: spacing.md }} testID="week-view">
      {byDay.map(({ dateKey, occ }) => (
        <View key={dateKey} style={{ gap: spacing.xs }}>
          <SectionHeader title={formatDay(dateKey, today, t)} right={<AppText muted>{occ.length}</AppText>} />
          <Card>
            {occ.length === 0 ? <AppText muted>{t('week.free')}</AppText> : null}
            {occ.map((o) => {
              const task = tasks.find((x) => x.id === o.taskId);
              if (!task) return null;
              const status = liveStatus(completionFor(completions, o.taskId, o.originalDateKey)?.status, o, now(), today);
              return (
                <View key={o.key}>
                  <ListRow icon={task.icon} title={task.title}
                    subtitle={[task.time ?? t('anytime'), o.moved ? t('week.movedFrom', { date: formatDay(o.originalDateKey, today, t) }) : ''].filter(Boolean).join(' · ')}
                    right={<StatusPill status={status} />} onPress={() => router.push(taskHref(o.taskId, o.originalDateKey) as never)} testID={`week-${o.key}`} />
                  {canMove ? (
                    <Row wrap>
                      <Button compact kind="ghost" label={moving === o.key ? t('common:actions.cancel') : t('week.move')}
                        onPress={() => setMoving(moving === o.key ? null : o.key)} testID={`move-${o.key}`} />
                    </Row>
                  ) : null}
                  {moving === o.key ? (
                    <View style={{ gap: spacing.xs, paddingVertical: spacing.sm }}>
                      <AppText variant="caption" muted>{t('week.moveTo')}</AppText>
                      <Row wrap>
                        {targets.map((d) => (
                          <Chip key={d} label={formatDay(d, today, t)} selected={d === o.dateKey} onPress={() => move(o, d)} testID={`moveto-${o.key}-${d}`} />
                        ))}
                      </Row>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </Card>
        </View>
      ))}
    </View>
  );
}
