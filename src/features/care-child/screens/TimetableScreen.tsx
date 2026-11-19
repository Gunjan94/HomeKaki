import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentMember } from '@/core/session/session-store';
import { AppText, Button, Card, Chip, EmptyState, ListRow, Pill, Row, Screen, SectionHeader, TextField } from '@/core/ui';
import { DayPicker, Message, OptionChips, resultMessage } from '../components/form';
import { useActor } from '../components/use-actor';
import { TIMETABLE_ICON, TIMETABLE_KINDS, type TimetableKind } from '../domain/timetable';
import { useCareChild } from '../store';

/** MC2 — school bus, drop-off, pick-up, tuition, CCA, enrichment → weekly tasks. */
export function TimetableScreen() {
  const { t } = useT('careChild');
  const params = useLocalSearchParams<{ childId?: string }>();
  const actor = useActor();
  const lang = useCurrentMember()?.language ?? 'en';
  const s = useCareChild(useShallow((x) => ({
    children: x.children, timetable: x.timetable, taskIds: x.timetableTaskIds,
    add: x.addTimetableEntry, remove: x.removeTimetableEntry, createMissing: x.createMissingTasks,
  })));
  const [childId, setChildId] = useState(params.childId ?? s.children[0]?.id ?? '');
  const [kind, setKind] = useState<TimetableKind>('pickUp');
  const [label, setLabel] = useState('');
  const [time, setTime] = useState('');
  const [place, setPlace] = useState('');
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [msg, setMsg] = useState<{ text: string | null; tone: 'info' | 'error' }>({ text: null, tone: 'info' });
  const canConfigure = can(actor.role, 'care.configure');
  const labels = { lang, kindLabel: (k: TimetableKind) => t(`timetable.kinds.${k}`) };
  const entries = s.timetable.filter((e) => e.childId === childId).sort((a, b) => a.time.localeCompare(b.time));

  const submit = () => {
    const r = s.add({ childId, kind, label, labelLang: lang, daysOfWeek: days, time: time.trim(), place }, actor, labels);
    setMsg(r.ok ? { text: t('timetable.taskLinked'), tone: 'info' } : { text: resultMessage(t, r), tone: 'error' });
    if (r.ok) { setLabel(''); setTime(''); setPlace(''); }
  };
  const createTasks = () => {
    const count = s.createMissing(childId, actor, labels);
    setMsg({ text: t('timetable.tasksCreated', { count }), tone: 'info' });
  };

  return (
    <Screen testID="cc-timetable">
      <Stack.Screen options={{ title: t('timetable.title') }} />
      {s.children.length === 0 ? <EmptyState icon="🗓️" message={t('list.empty')} /> : null}
      <Row wrap>
        {s.children.map((c) => (
          <Chip key={c.id} icon={c.avatarEmoji} label={c.name} selected={c.id === childId} onPress={() => setChildId(c.id)} testID={`cc-tt-child-${c.id}`} />
        ))}
      </Row>
      {entries.length === 0 ? <AppText muted>{t('timetable.empty')}</AppText> : null}
      {entries.map((e) => {
        const name = e.label || t(`timetable.kinds.${e.kind}`);
        return (
          <ListRow key={e.id} icon={TIMETABLE_ICON[e.kind]} title={`${e.time} · ${name}`}
            subtitle={[e.daysOfWeek.map((d) => t(`timetable.days.${d}`)).join(' '), e.place].filter(Boolean).join(' · ')}
            right={(
              <Row>
                {s.taskIds[e.id] ? <Pill tone="success" label={t('timetable.taskLinked')} /> : null}
                {canConfigure ? <Button compact kind="ghost" label={t('actions.delete')} onPress={() => s.remove(e.id, actor)} /> : null}
              </Row>
            )}
            testID={`cc-tt-${e.id}`} />
        );
      })}
      <Message text={msg.text} tone={msg.tone} />
      {canConfigure && childId ? (
        <>
          <Button kind="secondary" icon="✅" label={t('timetable.createTasks')} onPress={createTasks} testID="cc-tt-create-tasks" />
          <Card>
            <SectionHeader title={t('timetable.add')} />
            <OptionChips options={TIMETABLE_KINDS} value={kind} onChange={setKind} label={(k) => `${TIMETABLE_ICON[k]} ${t(`timetable.kinds.${k}`)}`} testID="cc-tt-kind" />
            <DayPicker value={days} onChange={setDays} testID="cc-tt-day" />
            <TextField label={t('fields.time')} value={time} onChangeText={setTime} placeholder="13:30" testID="cc-tt-time" />
            <TextField label={t('fields.label')} value={label} onChangeText={setLabel} testID="cc-tt-label" />
            <TextField label={t('fields.place')} value={place} onChangeText={setPlace} />
            <Button label={t('timetable.add')} onPress={submit} testID="cc-tt-add" />
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
