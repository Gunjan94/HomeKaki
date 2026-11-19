import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { AppText, Button, Card, ListRow, SectionHeader, TextField } from '@/core/ui';
import type { Child } from '../domain/profile';
import { ROUTINE_ICON, ROUTINE_KINDS, type RoutineKind } from '../domain/routines';
import { useCareChild } from '../store';
import { DayPicker, Message, OptionChips, resultMessage } from './form';
import { useActor } from './use-actor';

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

/** MC5 — bath, homework, screen-time limit and bedtime, configured per child by parents. */
export function RoutinesCard({ child }: { child: Child }) {
  const { t } = useT('careChild');
  const actor = useActor();
  const { routines, add, remove } = useCareChild(useShallow((s) => ({ routines: s.routines, add: s.addRoutine, remove: s.removeRoutine })));
  const [kind, setKind] = useState<RoutineKind>('bath');
  const [time, setTime] = useState('');
  const [minutes, setMinutes] = useState('');
  const [days, setDays] = useState<number[]>(EVERY_DAY);
  const [error, setError] = useState<string | null>(null);
  const mine = routines.filter((r) => r.childId === child.id).sort((a, b) => a.time.localeCompare(b.time));
  const canConfigure = can(actor.role, 'care.configure');

  const submit = () => {
    const mins = minutes.trim() ? Number(minutes) : undefined;
    const r = add({ childId: child.id, kind, time: time.trim(), daysOfWeek: days, ...(mins !== undefined ? { minutes: mins } : {}) }, actor);
    setError(resultMessage(t, r));
    if (r.ok) { setTime(''); setMinutes(''); }
  };

  return (
    <Card testID="cc-routines">
      <SectionHeader title={t('routines.title')} />
      {mine.length === 0 ? <AppText muted>{t('routines.empty')}</AppText> : null}
      {mine.map((r) => (
        <ListRow key={r.id} icon={ROUTINE_ICON[r.kind]} title={`${r.time} · ${t(`routines.kinds.${r.kind}`)}`}
          subtitle={[r.minutes ? t('routines.minutes', { count: r.minutes }) : '', r.daysOfWeek.map((d) => t(`timetable.days.${d}`)).join(' ')].filter(Boolean).join(' · ')}
          right={canConfigure ? <Button compact kind="ghost" label={t('actions.delete')} onPress={() => remove(r.id, actor)} /> : undefined}
          testID={`cc-routine-${r.id}`} />
      ))}
      {canConfigure ? (
        <>
          <OptionChips options={ROUTINE_KINDS} value={kind} onChange={setKind} label={(k) => t(`routines.kinds.${k}`)} testID="cc-routine-kind" />
          <DayPicker value={days} onChange={setDays} testID="cc-routine-day" />
          <TextField label={t('fields.time')} value={time} onChangeText={setTime} placeholder="19:30" testID="cc-routine-time" />
          <TextField label={t('fields.minutes')} value={minutes} onChangeText={setMinutes} keyboardType="number-pad" testID="cc-routine-minutes" />
          <Button kind="secondary" label={t('routines.add')} onPress={submit} testID="cc-routine-add" />
          <Message text={error} tone="error" />
        </>
      ) : null}
    </Card>
  );
}
