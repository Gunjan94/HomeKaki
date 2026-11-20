import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentMember } from '@/core/session/session-store';
import { spacing } from '@/core/theme/tokens';
import { Button, Card, Chip, EmptyState, ListGroup, ListRow, Screen, Sheet, StatusPill, TextField } from '@/core/ui';
import { DayPicker, Message, OptionChips, resultMessage } from '../components/form';
import { useCareBack } from '../components/nav';
import { useActor } from '../components/use-actor';
import { TIMETABLE_ICON, TIMETABLE_KINDS, type TimetableKind } from '../domain/timetable';
import { useCareChild } from '../store';

/** MC2 — school bus, drop-off, pick-up, tuition, CCA, enrichment → weekly tasks. */
export function TimetableScreen() {
  const { t } = useT('careChild');
  const params = useLocalSearchParams<{ childId?: string }>();
  const actor = useActor();
  const back = useCareBack();
  const lang = useCurrentMember()?.language ?? 'en';
  const s = useCareChild(useShallow((x) => ({
    children: x.children, timetable: x.timetable, taskIds: x.timetableTaskIds,
    add: x.addTimetableEntry, remove: x.removeTimetableEntry, createMissing: x.createMissingTasks,
  })));
  const [childId, setChildId] = useState(params.childId ?? s.children[0]?.id ?? '');
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<TimetableKind>('pickUp');
  const [label, setLabel] = useState('');
  const [time, setTime] = useState('');
  const [place, setPlace] = useState('');
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [msg, setMsg] = useState<{ text: string | null; tone: 'info' | 'error' }>({ text: null, tone: 'info' });
  const [formError, setFormError] = useState<string | null>(null);
  const canConfigure = can(actor.role, 'care.configure');
  const labels = { lang, kindLabel: (k: TimetableKind) => t(`timetable.kinds.${k}`) };
  const entries = s.timetable.filter((e) => e.childId === childId).sort((a, b) => a.time.localeCompare(b.time));

  const submit = () => {
    const r = s.add({ childId, kind, label, labelLang: lang, daysOfWeek: days, time: time.trim(), place }, actor, labels);
    if (!r.ok) {
      setFormError(resultMessage(t, r));
      return;
    }
    setFormError(null);
    setMsg({ text: t('timetable.taskLinked'), tone: 'info' });
    setLabel('');
    setTime('');
    setPlace('');
    setAdding(false);
  };
  const createTasks = () => {
    const count = s.createMissing(childId, actor, labels);
    setMsg({ text: t('timetable.tasksCreated', { count }), tone: 'info' });
  };

  return (
    <Screen
      back={back.label}
      onBack={back.onBack}
      title={t('timetable.title')}
      testID="cc-timetable"
      footer={canConfigure && childId ? (
        <Button size="lg" block icon="plus" label={t('timetable.add')} onPress={() => setAdding(true)} testID="cc-tt-open-add" />
      ) : undefined}
    >
      <Stack.Screen options={{ title: t('timetable.title') }} />
      {s.children.length === 0 ? <EmptyState icon="calendar" tone="sand" message={t('list.empty')} /> : null}
      {s.children.length > 1 ? (
        <View style={styles.chips}>
          {s.children.map((c) => (
            <Chip key={c.id} label={c.name} selected={c.id === childId} onPress={() => setChildId(c.id)} testID={`cc-tt-child-${c.id}`} />
          ))}
        </View>
      ) : null}
      {childId && entries.length === 0 ? (
        <Card padded={false}><EmptyState icon="calendar" tone="sand" message={t('timetable.empty')} /></Card>
      ) : null}
      {entries.length ? (
        <ListGroup>
          {entries.map((e) => {
            const name = e.label || t(`timetable.kinds.${e.kind}`);
            return (
              <ListRow
                key={e.id}
                icon={TIMETABLE_ICON[e.kind]}
                tone="amber"
                title={name}
                subtitle={[e.time, e.daysOfWeek.map((d) => t(`timetable.days.${d}`)).join(' '), e.place].filter(Boolean).join(' · ')}
                right={(
                  <View style={styles.actions}>
                    {s.taskIds[e.id] ? <StatusPill tone="success" icon="check" label={t('timetable.taskLinked')} /> : null}
                    {canConfigure ? (
                      <Button size="sm" kind="ghost" icon="trash" iconOnly label={t('timetable.remove', { name })} onPress={() => s.remove(e.id, actor)} />
                    ) : null}
                  </View>
                )}
                testID={`cc-tt-${e.id}`}
              />
            );
          })}
        </ListGroup>
      ) : null}
      <Message text={msg.text} tone={msg.tone} />
      {canConfigure && childId && entries.length ? (
        <Button kind="secondary" block icon="list" label={t('timetable.createTasks')} onPress={createTasks} testID="cc-tt-create-tasks" />
      ) : null}
      <Sheet
        visible={adding && canConfigure}
        onClose={() => setAdding(false)}
        title={t('timetable.add')}
        icon="calendar"
        tone="amber"
        testID="cc-tt-sheet"
        footer={<Button size="lg" block icon="plus" label={t('timetable.add')} onPress={submit} testID="cc-tt-add" />}
      >
        <OptionChips options={TIMETABLE_KINDS} value={kind} onChange={setKind} label={(k) => t(`timetable.kinds.${k}`)} testID="cc-tt-kind" />
        <DayPicker value={days} onChange={setDays} testID="cc-tt-day" />
        <TextField label={t('fields.time')} value={time} onChangeText={setTime} placeholder="13:30" testID="cc-tt-time" />
        <TextField label={t('fields.label')} value={label} onChangeText={setLabel} testID="cc-tt-label" />
        <TextField label={t('fields.place')} value={place} onChangeText={setPlace} />
        <Message text={formError} tone="error" />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actions: { alignItems: 'flex-end', gap: spacing.xs },
});
