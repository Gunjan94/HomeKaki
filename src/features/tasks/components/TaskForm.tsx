import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { memberName, useCurrentMember, useSession } from '@/core/session/session-store';
import { colors, radius, spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, Chip, IconTile, ListGroup, ListRow, Screen, TextField, type IconName } from '@/core/ui';
import { findConflicts } from '../domain/conflicts';
import { addDays, dayOfMonth, dayOfWeek, isTime } from '../domain/dates';
import type { Task, TaskRepeat } from '../domain/types';
import type { TaskInput } from '../domain/validation';
import { useTasks } from '../store';
import { formatDay } from './format';
import { iconFor, TASK_ICON_CHOICES } from './icons';
import { Notice } from './Notice';
import { PhotoField } from './PhotoField';

export interface TaskFormValues {
  readonly title: string;
  readonly icon: string;
  readonly steps: readonly string[];
  readonly templateId?: string;
  readonly task?: Task;
}

type RepeatKind = TaskRepeat['kind'];
const REPEAT_KINDS: readonly RepeatKind[] = ['once', 'daily', 'weekdays', 'weekly', 'monthly'];

function initialRepeat(task: Task | undefined, today: string) {
  const r = task?.repeat;
  return {
    kind: r?.kind ?? ('daily' as RepeatKind),
    days: r?.kind === 'weekly' ? [...r.daysOfWeek] : [dayOfWeek(today)],
    dom: String(r?.kind === 'monthly' ? r.dayOfMonth : dayOfMonth(today)),
    onceDate: r?.kind === 'once' ? r.dateKey : today,
  };
}

function buildRepeat(kind: RepeatKind, days: readonly number[], dom: string, onceDate: string): TaskRepeat {
  switch (kind) {
    case 'once':
      return { kind, dateKey: onceDate };
    case 'weekly':
      return { kind, daysOfWeek: days };
    case 'monthly':
      return { kind, dayOfMonth: Number(dom) || 0 };
    default:
      return { kind };
  }
}

/** Create / edit a task (B3, B4, B5, B7) with live conflict hints (B10), laid out like a sheet with a pinned Save. */
export function TaskForm({ initial, title: screenTitle, back, onBack, onSaved }: {
  readonly initial: TaskFormValues;
  readonly title: string;
  readonly back: string;
  readonly onBack: () => void;
  readonly onSaved: (id: string) => void;
}) {
  const { t } = useT('tasks');
  const me = useCurrentMember();
  const members = useSession((s) => s.members);
  const tasks = useTasks((s) => s.tasks);
  const exceptions = useTasks((s) => s.exceptions);
  const today = todayKey();
  const task = initial.task;
  const rep = initialRepeat(task, today);

  const [title, setTitle] = useState(initial.title);
  const [icon, setIcon] = useState<IconName>(iconFor(initial.icon, 'note'));
  const [kind, setKind] = useState<RepeatKind>(rep.kind);
  const [days, setDays] = useState<readonly number[]>(rep.days);
  const [dom, setDom] = useState(rep.dom);
  const [onceDate, setOnceDate] = useState(rep.onceDate);
  const [time, setTime] = useState(task?.time ?? '');
  const [steps, setSteps] = useState<readonly string[]>(initial.steps);
  const [newStep, setNewStep] = useState('');
  const [photoUri, setPhotoUri] = useState(task?.photoUri);
  const [proofRequired, setProofRequired] = useState(task?.proofRequired ?? false);
  const [urgent, setUrgent] = useState(task?.urgent ?? false);
  const [error, setError] = useState<string | null>(null);

  const repeat = useMemo(() => buildRepeat(kind, days, dom, onceDate), [kind, days, dom, onceDate]);
  const createdBy = task?.createdBy ?? me?.id ?? '';
  const timeValue = time.trim() === '' ? undefined : time.trim();
  const durationMin = task?.durationMin ?? 30;
  const icons = TASK_ICON_CHOICES.includes(icon) ? TASK_ICON_CHOICES : [icon, ...TASK_ICON_CHOICES];

  const conflicts = useMemo(() => {
    if (!timeValue || !isTime(timeValue)) return [];
    const candidate = { id: task?.id ?? '__draft__', repeat, startDateKey: task?.startDateKey ?? today, time: timeValue, createdBy, durationMin };
    return findConflicts(candidate, tasks, exceptions, today, 14).slice(0, 3);
  }, [timeValue, repeat, tasks, exceptions, today, createdBy, durationMin, task?.id, task?.startDateKey]);

  const toggleDay = (d: number) => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d]);
  const addStep = () => {
    if (!newStep.trim()) return;
    setSteps([...steps, newStep.trim()]);
    setNewStep('');
  };

  const save = () => {
    if (!me) return;
    const input: TaskInput = {
      title,
      lang: task?.lang ?? me.language,
      icon,
      repeat,
      startDateKey: task?.startDateKey ?? (repeat.kind === 'once' ? repeat.dateKey : today),
      time: timeValue,
      durationMin,
      steps,
      photoUri,
      proofRequired,
      urgent,
      createdBy,
      assigneeId: task?.assigneeId ?? members.find((m) => m.role === 'helper')?.id,
      templateId: initial.templateId,
      source: task?.source ?? 'manual',
    };
    const res = task ? useTasks.getState().updateTask(task.id, input, me.id) : useTasks.getState().addTask(input);
    if (res.ok) onSaved(res.value);
    else setError(res.error);
  };

  return (
    <Screen
      testID="new-task-screen"
      title={screenTitle}
      back={back}
      onBack={onBack}
      footer={
        <View style={styles.footer}>
          {error ? <AppText variant="subhead" color={colors.danger} testID="task-error">{t(`errors.${error}`)}</AppText> : null}
          <Button block size="lg" icon="check" label={t('common:actions.save')} onPress={save} testID="task-save" />
        </View>
      }
    >
      <View style={styles.form} testID="task-form">
        <TextField label={t('form.title')} value={title} onChangeText={setTitle} testID="task-title" />

        <Field label={t('form.icon')}>
          <View style={styles.icons} accessibilityRole="radiogroup">
            {icons.map((name, i) => (
              <Pressable
                key={name}
                onPress={() => setIcon(name)}
                accessibilityRole="radio"
                accessibilityState={{ selected: icon === name }}
                accessibilityLabel={`${t('form.icon')} ${i + 1}`}
                style={[styles.iconChoice, icon === name && styles.iconOn]}
                testID={`icon-${name}`}
              >
                <IconTile name={name} tone={icon === name ? 'teal' : 'sand'} size="sm" />
              </Pressable>
            ))}
          </View>
        </Field>

        <Field label={t('form.repeat')}>
          <View style={styles.wrapRow}>
            {REPEAT_KINDS.map((k) => (
              <Chip key={k} label={t(`repeat.${k}`)} selected={kind === k} onPress={() => setKind(k)} testID={`repeat-${k}`} />
            ))}
          </View>
          {kind === 'weekly' ? (
            <View style={styles.wrapRow}>
              {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                <Chip key={d} label={t(`days.${d}`)} selected={days.includes(d)} onPress={() => toggleDay(d)} testID={`day-${d}`} />
              ))}
            </View>
          ) : null}
          {kind === 'monthly' ? <TextField label={t('form.dayOfMonth')} value={dom} onChangeText={setDom} keyboardType="number-pad" testID="task-dom" /> : null}
          {kind === 'once' ? (
            <View style={styles.wrapRow}>
              {Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((d) => (
                <Chip key={d} label={formatDay(d, today, t)} selected={onceDate === d} onPress={() => setOnceDate(d)} testID={`once-${d}`} />
              ))}
            </View>
          ) : null}
        </Field>

        <TextField label={t('form.time')} placeholder={t('form.timePlaceholder')} value={time} onChangeText={setTime} testID="task-time" />

        {conflicts.length > 0 ? (
          <Card tone="warning" testID="conflict-hint" style={styles.conflict}>
            <Notice icon="alert" tone="warning" text={t('conflict.title')} />
            {conflicts.map((c) => (
              <AppText key={`${c.dateKey}-${c.otherTaskId}`} variant="subhead">
                {t('conflict.line', {
                  date: formatDay(c.dateKey, today, t),
                  time: c.otherTime,
                  title: tasks.find((x) => x.id === c.otherTaskId)?.title ?? '',
                  name: memberName(members, c.otherCreatedBy),
                })}
              </AppText>
            ))}
          </Card>
        ) : null}

        <Field label={t('form.steps')}>
          {steps.length ? (
            <ListGroup>
              {steps.map((s, i) => (
                <ListRow
                  key={`${i}-${s}`}
                  title={`${i + 1}. ${s}`}
                  right={
                    <Button iconOnly size="sm" kind="ghost" icon="x" label={t('form.removeStep', { n: i + 1 })} onPress={() => setSteps(steps.filter((_, j) => j !== i))} testID={`remove-step-${i}`} />
                  }
                />
              ))}
            </ListGroup>
          ) : null}
          <View style={styles.addStep}>
            <View style={styles.flex}>
              <TextField label={t('form.newStep')} value={newStep} onChangeText={setNewStep} testID="task-new-step" />
            </View>
            <Button size="md" kind="secondary" icon="plus" label={t('common:actions.add')} onPress={addStep} testID="task-add-step" />
          </View>
        </Field>

        <Card>
          <PhotoField label={t('form.photo')} uri={photoUri} onChange={setPhotoUri} testID="task-photo" />
        </Card>

        <ListGroup>
          <ListRow icon="camera" tone="sky" title={t('form.proofRequired')} right={<Switch value={proofRequired} onValueChange={setProofRequired} accessibilityLabel={t('form.proofRequired')} testID="task-proof" />} />
          <ListRow icon="alert" tone="danger" title={t('form.urgent')} right={<Switch value={urgent} onValueChange={setUrgent} accessibilityLabel={t('form.urgent')} testID="task-urgent" />} />
        </ListGroup>
      </View>
    </Screen>
  );
}

function Field({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <View style={styles.field}>
      <AppText variant="subhead" weight="semibold" muted>{label}</AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.xl },
  field: { gap: spacing.sm },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  icons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  iconChoice: { padding: 4, borderRadius: radius.md, borderWidth: 2, borderColor: 'transparent' },
  iconOn: { borderColor: colors.primary },
  conflict: { gap: spacing.sm },
  addStep: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  footer: { gap: spacing.sm },
  flex: { flex: 1 },
});
