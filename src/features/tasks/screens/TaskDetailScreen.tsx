import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { now, todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { isLanguageCode } from '@/core/i18n/languages';
import { JourneyTarget } from '@/core/journey/JourneyTarget';
import { can } from '@/core/session/permissions';
import { memberName, useCurrentMember, useCurrentRole, useSession } from '@/core/session/session-store';
import { colors, helperMinTouch, radius, ramp, spacing, tones } from '@/core/theme/tokens';
import {
  AppText, Avatar, Button, Card, Chip, EmptyState, Icon, IconTile, ListGroup, ListRow, Screen, SectionHeader, Sheet, SpeakButton,
  StatusPill, TranslatedText, useToast,
} from '@/core/ui';
import { CommentThread } from '../components/CommentThread';
import { describeRepeat, formatDay } from '../components/format';
import { iconFor } from '../components/icons';
import { goBack } from '../components/nav';
import { Notice } from '../components/Notice';
import { PhotoField, PhotoView } from '../components/PhotoField';
import { RESPOND_KINDS, RESPOND_LOOK, RespondSheet, type RespondKind } from '../components/RespondSheets';
import { TaskStatusPill } from '../components/StatusPill';
import { isDateKey } from '../domain/dates';
import { occurrenceDate } from '../domain/recurrence';
import { liveStatus } from '../domain/schedule';
import { occurrenceKey } from '../domain/types';
import { completionFor, useTasks } from '../store';

const NO_CHECKS: readonly string[] = [];
const HIDE_HEADER = { headerShown: false } as const;

/** Task detail: steps (B4), reference photo (B5), answers (B6/B7), live status (B9), messages (B8). */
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
  const toast = useToast();
  const [respond, setRespond] = useState<RespondKind | null>(null);
  const [manage, setManage] = useState(false);
  const [proofUri, setProofUri] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);

  const helper = role === 'helper';
  const back = helper ? t('common:tabs.today') : true;
  const onBack = () => goBack(helper ? '/' : '/plan');

  if (!task) {
    return (
      <Screen testID="task-detail" back={back} onBack={onBack}>
        <Stack.Screen options={HIDE_HEADER} />
        <Card padded={false}>
          <EmptyState icon="search" tone="sand" message={t('errors.notFound')} />
        </Card>
      </Screen>
    );
  }
  // `dateKey` identifies the occurrence (completions, steps); `shownDate` is where it falls after a move.
  const shownDate = occurrenceDate(task, dateKey, exceptions);
  const scheduled = shownDate !== null;
  const completion = completionFor(completions, task.id, dateKey);
  const status = liveStatus(completion?.status, { dateKey: shownDate ?? dateKey, time: task.time }, now(), today);
  const canAnswer = can(role, 'tasks.complete') && scheduled;
  const canManage = can(role, 'tasks.create');
  const icon = iconFor(task.icon);
  const by = memberName(members, task.createdBy);
  const byRole = members.find((m) => m.id === task.createdBy)?.role;

  const markDone = () => {
    if (!me) return;
    const res = useTasks.getState().respond(task.id, dateKey, me.id, { status: 'done', proofUri });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setError(null);
    toast.show({ message: t('today.doneToast'), icon: 'check-circle' });
  };
  const undo = () => {
    useTasks.getState().undoResponse(task.id, dateKey);
    setProofUri(undefined);
  };
  const confirmDelete = () => {
    setManage(false);
    Alert.alert(t('detail.deleteTitle'), t('detail.deleteBody'), [
      { text: t('common:actions.cancel'), style: 'cancel' },
      {
        text: t('common:actions.delete'),
        style: 'destructive',
        onPress: () => {
          if (me && useTasks.getState().deleteTask(task.id, me.id)) onBack();
        },
      },
    ]);
  };

  const footer = canAnswer ? (
    completion ? (
      <Button block kind="ghost" icon="undo" label={t('respond.undo')} onPress={undo} testID="respond-undo" />
    ) : (
      <View style={styles.footer} testID="response-panel">
        <JourneyTarget id="tasks.detail.done">
          <Button block size="lg" icon="check" label={t('respond.done')} onPress={markDone} disabled={task.proofRequired && !proofUri} testID="respond-done" />
        </JourneyTarget>
        <View style={styles.answers}>
          {RESPOND_KINDS.map((k) => (
            <JourneyTarget key={k} id={`tasks.detail.${k}`} radius={radius.md} style={styles.answerWrap}>
              <AnswerButton kind={k} label={t(`respond.${k}`)} onPress={() => setRespond(k)} />
            </JourneyTarget>
          ))}
        </View>
      </View>
    )
  ) : undefined;

  return (
    <Screen
      testID="task-detail"
      back={back}
      onBack={onBack}
      headerRight={
        <View style={styles.headerRight}>
          {isLanguageCode(task.lang) ? <SpeakButton text={task.title} language={task.lang} /> : null}
          {canManage ? (
            <Button iconOnly kind="ghost" size="sm" icon="more" label={t('common:ui.moreOptions')} onPress={() => setManage(true)} testID="task-manage" />
          ) : null}
        </View>
      }
      footer={footer}
    >
      <Stack.Screen options={HIDE_HEADER} />
      <View style={styles.head}>
        <IconTile name={icon} tone={task.urgent ? 'danger' : 'teal'} size="lg" />
        <TranslatedText text={task.title} lang={task.lang} variant="title1" accessibilityRole="header" />
        <View style={styles.chips}>
          <Chip
            tone="sand"
            icon="clock"
            label={[formatDay(shownDate ?? dateKey, today, t), task.time ?? t('anytime'), t('respond.minutes', { count: task.durationMin })].join(' · ')}
          />
          <Chip tone="sand" icon="calendar" label={describeRepeat(task.repeat, today, t)} />
          <View style={styles.person}>
            <Avatar name={by} role={byRole} size={20} />
            <AppText variant="subhead" weight="medium" color={tones.sand.fg}>{t('detail.by', { name: by })}</AppText>
          </View>
        </View>
        <View style={styles.chips}>
          <TaskStatusPill status={status} />
          {task.urgent ? <StatusPill label={t('urgent')} tone="danger" icon="alert" /> : null}
        </View>
      </View>

      {task.proofRequired && completion?.status !== 'done' ? <Notice icon="camera" tone="sky" text={t('respond.photoHint')} /> : null}

      {completion ? (
        <Card tone={completion.status === 'done' ? 'success' : 'warning'} testID="completion">
          <View style={styles.completionHead}>
            <Icon name={completion.status === 'done' ? 'check-circle' : RESPOND_LOOK[completion.status].icon} size={22} color={completion.status === 'done' ? colors.success : colors.warning} />
            <AppText variant="headline" style={styles.flex}>
              {t('detail.responseBy', { status: t(`status.${completion.status}`), name: memberName(members, completion.by) })}
            </AppText>
          </View>
          {completion.itemName ? <AppText>{completion.itemName}</AppText> : null}
          {completion.reason ? <TranslatedText text={completion.reason} lang={completion.reasonLang} variant="body" /> : null}
          {completion.proofUri ? <PhotoView uri={completion.proofUri} label={t('respond.proof')} /> : null}
        </Card>
      ) : null}

      {task.photoUri ? <PhotoView uri={task.photoUri} label={t('form.photo')} /> : null}

      {task.steps.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title={t('form.steps')} icon="list" count={`${checks.length}/${task.steps.length}`} />
          <ListGroup>
            {task.steps.map((s) => (
              <StepRow
                key={s.id}
                text={s.text}
                lang={task.lang}
                checked={checks.includes(s.id)}
                disabled={!can(role, 'tasks.complete')}
                onPress={() => useTasks.getState().toggleStep(task.id, dateKey, s.id)}
                testID={`step-${s.id}`}
              />
            ))}
          </ListGroup>
        </View>
      ) : null}

      {canAnswer && !completion && task.proofRequired ? (
        <Card>
          <PhotoField label={t('respond.proof')} uri={proofUri} onChange={setProofUri} cameraOnly testID="proof-photo" />
        </Card>
      ) : null}
      {error ? <AppText color={colors.danger} testID="respond-error">{t(`errors.${error}`)}</AppText> : null}

      <CommentThread taskId={task.id} />

      <RespondSheet target={respond ? { taskId: task.id, dateKey, kind: respond } : null} onClose={() => setRespond(null)} />
      {manage ? (
        <Sheet visible onClose={() => setManage(false)} title={t('detail.manage')} subtitle={task.title} icon={icon} testID="manage-sheet">
          <ListGroup>
            <ListRow
              icon="pencil"
              tone="teal"
              title={t('common:actions.edit')}
              onPress={() => {
                setManage(false);
                router.push(`/tasks/new?id=${task.id}` as never);
              }}
              testID="task-edit"
            />
            {scheduled ? (
              <ListRow
                icon="x-circle"
                tone="sand"
                title={t('week.skip')}
                subtitle={formatDay(shownDate ?? dateKey, today, t)}
                onPress={() => {
                  setManage(false);
                  useTasks.getState().skip(task.id, dateKey);
                }}
                testID="task-skip"
              />
            ) : null}
            <ListRow icon="trash" tone="danger" title={t('common:actions.delete')} onPress={confirmDelete} testID="task-delete" />
          </ListGroup>
        </Sheet>
      ) : null}
    </Screen>
  );
}

function AnswerButton({ kind, label, onPress }: { readonly kind: RespondKind; readonly label: string; readonly onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.answer, pressed && styles.pressed]}
      testID={`respond-${kind}`}
    >
      <Icon name={RESPOND_LOOK[kind].icon} size={22} color={colors.primary} />
      <AppText variant="subhead" weight="semibold" color={colors.primary} numberOfLines={2} style={styles.center}>{label}</AppText>
    </Pressable>
  );
}

function StepRow({ text, lang, checked, disabled, onPress, testID }: {
  readonly text: string;
  readonly lang: string;
  readonly checked: boolean;
  readonly disabled: boolean;
  readonly onPress: () => void;
  readonly testID: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      accessibilityLabel={text}
      style={({ pressed }) => [styles.step, pressed && styles.pressed]}
      testID={testID}
    >
      <View style={[styles.box, checked && styles.boxOn]}>
        {checked ? <Icon name="check" size={18} color="#FFFFFF" strokeWidth={2.6} /> : null}
      </View>
      <View style={styles.flex}>
        <TranslatedText text={text} lang={lang} variant="headline" color={checked ? colors.textMuted : colors.text} style={checked ? styles.struck : undefined} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  head: { gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' },
  person: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 3, paddingRight: spacing.md, minHeight: 32,
    borderRadius: radius.pill, backgroundColor: tones.sand.bg,
  },
  completionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  section: { gap: spacing.sm },
  step: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: helperMinTouch + 8, paddingHorizontal: 14, paddingVertical: spacing.sm },
  box: {
    width: 28, height: 28, borderRadius: 8, borderWidth: 2, borderColor: ramp.sand[300], alignItems: 'center', justifyContent: 'center',
  },
  boxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  struck: { textDecorationLine: 'line-through', textDecorationColor: ramp.sand[400] },
  footer: { gap: 10 },
  answers: { flexDirection: 'row', gap: spacing.sm },
  answerWrap: { flex: 1 },
  answer: {
    minHeight: 64, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 3, paddingHorizontal: 4,
    backgroundColor: ramp.teal[50],
  },
  pressed: { opacity: 0.7 },
  center: { textAlign: 'center' },
  flex: { flex: 1 },
});
