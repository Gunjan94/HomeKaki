import { useMemo, useState } from 'react';
import { Switch, View } from 'react-native';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { memberName, useCurrentMember, useSession } from '@/core/session/session-store';
import { colors, spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, Chip, Row, TextField } from '@/core/ui';
import { findConflicts } from '../domain/conflicts';
import { addDays, dayOfMonth, dayOfWeek, isTime } from '../domain/dates';
import type { Task, TaskRepeat } from '../domain/types';
import type { TaskInput } from '../domain/validation';
import { useTasks } from '../store';
import { formatDay } from './format';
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

/** Create / edit a task (B3, B4, B5, B7) with live conflict hints (B10). */
export function TaskForm({ initial, onSaved }: { readonly initial: TaskFormValues; readonly onSaved: (id: string) => void }) {
  const { t } = useT('tasks');
  const me = useCurrentMember();
  const members = useSession((s) => s.members);
  const tasks = useTasks((s) => s.tasks);
  const exceptions = useTasks((s) => s.exceptions);
  const today = todayKey();
  const task = initial.task;
  const rep = initialRepeat(task, today);

  const [title, setTitle] = useState(initial.title);
  const [icon, setIcon] = useState(initial.icon);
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
      icon: icon.trim() || '📝',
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
    <View style={{ gap: spacing.lg }} testID="task-form">
      <Row>
        <View style={{ width: 80 }}>
          <TextField label={t('form.icon')} value={icon} onChangeText={setIcon} testID="task-icon" />
        </View>
        <View style={{ flex: 1 }}>
          <TextField label={t('form.title')} value={title} onChangeText={setTitle} testID="task-title" />
        </View>
      </Row>

      <View style={{ gap: spacing.sm }}>
        <AppText variant="caption" muted>{t('form.repeat')}</AppText>
        <Row wrap>
          {REPEAT_KINDS.map((k) => (
            <Chip key={k} label={t(`repeat.${k}`)} selected={kind === k} onPress={() => setKind(k)} testID={`repeat-${k}`} />
          ))}
        </Row>
        {kind === 'weekly' ? (
          <Row wrap>
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <Chip key={d} label={t(`days.${d}`)} selected={days.includes(d)} onPress={() => toggleDay(d)} testID={`day-${d}`} />
            ))}
          </Row>
        ) : null}
        {kind === 'monthly' ? <TextField label={t('form.dayOfMonth')} value={dom} onChangeText={setDom} keyboardType="number-pad" testID="task-dom" /> : null}
        {kind === 'once' ? (
          <Row wrap>
            {Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((d) => (
              <Chip key={d} label={formatDay(d, today, t)} selected={onceDate === d} onPress={() => setOnceDate(d)} testID={`once-${d}`} />
            ))}
          </Row>
        ) : null}
      </View>

      <TextField label={t('form.time')} placeholder={t('form.timePlaceholder')} value={time} onChangeText={setTime} testID="task-time" />

      {conflicts.length > 0 ? (
        <Card tone="warning" testID="conflict-hint">
          <AppText bold>⚠️ {t('conflict.title')}</AppText>
          {conflicts.map((c) => (
            <AppText key={`${c.dateKey}-${c.otherTaskId}`} variant="caption">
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

      <View style={{ gap: spacing.sm }}>
        <AppText variant="caption" muted>{t('form.steps')}</AppText>
        {steps.map((s, i) => (
          <Row key={`${i}-${s}`}>
            <AppText style={{ flex: 1 }}>{`${i + 1}. ${s}`}</AppText>
            <Button compact kind="ghost" icon="✕" label={t('form.removeStep', { n: i + 1 })} onPress={() => setSteps(steps.filter((_, j) => j !== i))} testID={`remove-step-${i}`} />
          </Row>
        ))}
        <Row>
          <View style={{ flex: 1 }}>
            <TextField label={t('form.newStep')} value={newStep} onChangeText={setNewStep} testID="task-new-step" />
          </View>
          <Button compact kind="secondary" label={t('common:actions.add')} onPress={addStep} testID="task-add-step" />
        </Row>
      </View>

      <PhotoField label={t('form.photo')} uri={photoUri} onChange={setPhotoUri} testID="task-photo" />

      <ToggleRow label={t('form.proofRequired')} value={proofRequired} onChange={setProofRequired} testID="task-proof" />
      <ToggleRow label={t('form.urgent')} value={urgent} onChange={setUrgent} testID="task-urgent" />

      {error ? <AppText color={colors.danger} testID="task-error">{t(`errors.${error}`)}</AppText> : null}
      <Button label={t('common:actions.save')} onPress={save} testID="task-save" />
    </View>
  );
}

function ToggleRow({ label, value, onChange, testID }: { label: string; value: boolean; onChange: (v: boolean) => void; testID: string }) {
  return (
    <Row>
      <AppText style={{ flex: 1 }}>{label}</AppText>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={label} testID={testID} />
    </Row>
  );
}
