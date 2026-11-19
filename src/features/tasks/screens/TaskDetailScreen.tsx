import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Alert, Pressable, View } from 'react-native';

import { now, todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { isLanguageCode } from '@/core/i18n/languages';
import { can } from '@/core/session/permissions';
import { memberName, useCurrentMember, useCurrentRole, useSession } from '@/core/session/session-store';
import { colors, minTouch, spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, EmptyState, Pill, Row, Screen, SectionHeader, SpeakButton, TranslatedText } from '@/core/ui';
import { CommentThread } from '../components/CommentThread';
import { describeRepeat, formatDay } from '../components/format';
import { PhotoView } from '../components/PhotoField';
import { ResponsePanel } from '../components/ResponsePanel';
import { StatusPill } from '../components/StatusPill';
import { isDateKey } from '../domain/dates';
import { occurrenceDate } from '../domain/recurrence';
import { liveStatus } from '../domain/schedule';
import { occurrenceKey } from '../domain/types';
import { completionFor, useTasks } from '../store';

const NO_CHECKS: readonly string[] = [];

/** Task detail: steps (B4), reference photo (B5), responses (B6/B7), live status (B9), comments (B8). */
export function TaskDetailScreen() {
  const { t } = useT('tasks');
  const { id, date } = useLocalSearchParams<{ id: string; date?: string }>();
  const role = useCurrentRole();
  const me = useCurrentMember();
  const members = useSession((s) => s.members);
  const task = useTasks((s) => s.tasks.find((x) => x.id === id));
  const completions = useTasks((s) => s.completions);
  const exceptions = useTasks((s) => s.exceptions);
  const today = todayKey();
  const dateKey = date && isDateKey(date) ? date : today;
  const checks = useTasks((s) => s.stepChecks[occurrenceKey(id, dateKey)] ?? NO_CHECKS);

  if (!task) {
    return (
      <Screen testID="task-detail">
        <Stack.Screen options={{ title: t('detail.title') }} />
        <EmptyState icon="🔍" message={t('errors.notFound')} />
      </Screen>
    );
  }
  // `dateKey` identifies the occurrence (completions, steps); `shownDate` is where it falls after a move.
  const shownDate = occurrenceDate(task, dateKey, exceptions);
  const scheduled = shownDate !== null;
  const completion = completionFor(completions, task.id, dateKey);
  const status = liveStatus(completion?.status, { dateKey: shownDate ?? dateKey, time: task.time }, now(), today);
  const canComplete = can(role, 'tasks.complete');
  const canManage = can(role, 'tasks.create');
  const confirmDelete = () =>
    Alert.alert(t('detail.deleteTitle'), t('detail.deleteBody'), [
      { text: t('common:actions.cancel'), style: 'cancel' },
      {
        text: t('common:actions.delete'),
        style: 'destructive',
        onPress: () => {
          if (me && useTasks.getState().deleteTask(task.id, me.id)) router.back();
        },
      },
    ]);

  return (
    <Screen testID="task-detail">
      <Stack.Screen options={{ title: t('detail.title') }} />
      <Card>
        <Row>
          <AppText style={{ fontSize: 40 }}>{task.icon}</AppText>
          <View style={{ flex: 1 }}>
            <TranslatedText text={task.title} lang={task.lang} variant="title" />
            <AppText variant="caption" muted>
              {[formatDay(shownDate ?? dateKey, today, t), task.time ?? t('anytime'), describeRepeat(task.repeat, today, t), t('detail.by', { name: memberName(members, task.createdBy) })].join(' · ')}
            </AppText>
          </View>
          {isLanguageCode(task.lang) ? <SpeakButton text={task.title} language={task.lang} /> : null}
        </Row>
        <Row wrap>
          <StatusPill status={status} />
          {task.urgent ? <Pill label={t('urgent')} tone="danger" /> : null}
          {task.proofRequired ? <Pill label={t('detail.proofNeeded')} tone="info" /> : null}
        </Row>
      </Card>

      {task.photoUri ? <PhotoView uri={task.photoUri} label={t('form.photo')} /> : null}

      {task.steps.length > 0 ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t('form.steps')} right={<AppText muted>{t('steps.progress', { done: checks.length, total: task.steps.length })}</AppText>} />
          {task.steps.map((s) => {
            const checked = checks.includes(s.id);
            return (
              <Pressable key={s.id} accessibilityRole="checkbox" accessibilityState={{ checked, disabled: !canComplete }} disabled={!canComplete}
                onPress={() => useTasks.getState().toggleStep(task.id, dateKey, s.id)} testID={`step-${s.id}`}
                style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: minTouch }}>
                <AppText variant="title" color={checked ? colors.success : colors.textMuted}>{checked ? '☑' : '☐'}</AppText>
                <View style={{ flex: 1 }}><TranslatedText text={s.text} lang={task.lang} variant="body" /></View>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {completion ? (
        <Card tone={completion.status === 'done' ? 'success' : 'warning'} testID="completion">
          <AppText bold>{t('detail.responseBy', { status: t(`status.${completion.status}`), name: memberName(members, completion.by) })}</AppText>
          {completion.itemName ? <AppText>{completion.itemName}</AppText> : null}
          {completion.reason ? <TranslatedText text={completion.reason} lang={completion.reasonLang} variant="body" /> : null}
          {completion.proofUri ? <PhotoView uri={completion.proofUri} label={t('respond.proof')} /> : null}
        </Card>
      ) : null}

      {canComplete && scheduled ? <ResponsePanel task={task} dateKey={dateKey} completion={completion} /> : null}

      {canManage ? (
        <Row wrap>
          <Button compact kind="secondary" label={t('common:actions.edit')} onPress={() => router.push(`/tasks/new?id=${task.id}` as never)} testID="task-edit" />
          {scheduled ? <Button compact kind="secondary" label={t('week.skip')} onPress={() => useTasks.getState().skip(task.id, dateKey)} testID="task-skip" /> : null}
          <Button compact kind="danger" label={t('common:actions.delete')} onPress={confirmDelete} testID="task-delete" />
        </Row>
      ) : null}

      <CommentThread taskId={task.id} />
    </Screen>
  );
}
