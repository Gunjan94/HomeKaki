import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { colors } from '@/core/theme/tokens';
import { AppText, Button, Card, Chip, EmptyState, Pill, Row, Screen, SectionHeader, TextField, TranslatedText } from '@/core/ui';
import { Photo, PhotoField } from '../components/PhotoField';
import { ROUTINE_TEMPLATES, isRoutineDone } from '../domain/routines';
import { ROUTINE_KINDS, type CareRoutine, type RoutineKind } from '../domain/types';
import { useProfile, useWritingLang } from '../hooks';
import { useCareElderly } from '../store';

/** ME4 — daily care routines from templates, with a reference photo; each becomes a daily task. */
export function RoutinesScreen({ elderlyId }: { elderlyId: string }) {
  const { t } = useT('careElderly');
  const role = useCurrentRole();
  const profile = useProfile(elderlyId);
  const all = useCareElderly((s) => s.routines);
  const routines = all.filter((r) => r.elderlyId === elderlyId);
  return (
    <Screen title={t('routines.title')} subtitle={profile?.name} testID="ce-routines">
      <Stack.Screen options={{ title: t('routines.title') }} />
      {routines.length === 0 ? <EmptyState icon="🛁" message={t('routines.none')} /> : null}
      {routines.map((r) => <RoutineCard key={r.id} routine={r} />)}
      {can(role, 'care.configure') ? <AddRoutineForm elderlyId={elderlyId} /> : null}
    </Screen>
  );
}

function RoutineCard({ routine }: { routine: CareRoutine }) {
  const { t } = useT('careElderly');
  const role = useCurrentRole();
  const doneList = useCareElderly((s) => s.routineDone);
  const markDone = useCareElderly((s) => s.markRoutineDone);
  const removeRoutine = useCareElderly((s) => s.removeRoutine);
  const tpl = ROUTINE_TEMPLATES[routine.kind];
  const done = isRoutineDone(doneList, routine.id, todayKey());
  return (
    <Card testID={`ce-routine-${routine.id}`} tone={done ? 'success' : 'default'}>
      <Row>
        <AppText style={{ fontSize: 30 }}>{tpl.icon}</AppText>
        <View style={{ flex: 1 }}>
          <AppText variant="bodyLarge" bold>{t(`routines.kinds.${routine.kind}`)}</AppText>
          <AppText variant="caption" muted>{routine.time ?? t('routines.anytime')}</AppText>
        </View>
        {routine.taskId ? <Pill tone="info" label={t('routines.inTasks')} /> : null}
      </Row>
      <Photo uri={routine.photoUri} label={t('routines.photo')} />
      {tpl.stepKeys.map((k) => <AppText key={k}>• {t(`routines.steps.${routine.kind}.${k}`)}</AppText>)}
      {routine.note ? <TranslatedText variant="body" text={routine.note} lang={routine.lang} /> : null}
      <Row wrap>
        {done ? <Pill tone="success" label={`✓ ${t('routines.doneToday')}`} /> : null}
        {!done && can(role, 'care.log') ? (
          <Button compact kind="success" icon="✓" label={t('routines.markDone')} onPress={() => markDone(routine.id)} testID={`ce-routine-done-${routine.id}`} />
        ) : null}
        {can(role, 'care.configure') ? <Button compact kind="ghost" label={t('common:actions.delete')} onPress={() => removeRoutine(routine.id)} /> : null}
      </Row>
    </Card>
  );
}

function AddRoutineForm({ elderlyId }: { elderlyId: string }) {
  const { t } = useT('careElderly');
  const lang = useWritingLang();
  const addRoutine = useCareElderly((s) => s.addRoutine);
  const [kind, setKind] = useState<RoutineKind>('walk');
  const [time, setTime] = useState(ROUTINE_TEMPLATES.walk.defaultTime);
  const [note, setNote] = useState('');
  const [photoUri, setPhotoUri] = useState<string>();
  const [error, setError] = useState<string>();
  const choose = (k: RoutineKind) => {
    setKind(k);
    setTime(ROUTINE_TEMPLATES[k].defaultTime);
  };
  const submit = () => {
    const res = addRoutine(elderlyId, { kind, time: time.trim() || undefined, note, lang, photoUri });
    if (!res.ok) return setError(res.error);
    setError(undefined);
    setNote('');
    setPhotoUri(undefined);
  };
  return (
    <Card testID="ce-add-routine">
      <SectionHeader title={t('routines.add')} />
      <AppText variant="caption" muted>{t('routines.templates')}</AppText>
      <Row wrap>
        {ROUTINE_KINDS.map((k) => (
          <Chip key={k} icon={ROUTINE_TEMPLATES[k].icon} label={t(`routines.kinds.${k}`)} selected={kind === k} onPress={() => choose(k)} testID={`ce-rkind-${k}`} />
        ))}
      </Row>
      {ROUTINE_TEMPLATES[kind].stepKeys.map((k) => <AppText key={k} variant="caption">• {t(`routines.steps.${kind}.${k}`)}</AppText>)}
      <TextField label={t('appointments.time')} placeholder="HH:mm" value={time} onChangeText={setTime} testID="ce-routine-time" />
      <TextField label={t('routines.note')} value={note} onChangeText={setNote} multiline testID="ce-routine-note" />
      <AppText variant="caption" muted>{t('routines.photo')}</AppText>
      <PhotoField uri={photoUri} onChange={setPhotoUri} />
      {error ? <AppText color={colors.danger}>{t(error)}</AppText> : null}
      <Button icon="➕" label={t('routines.add')} onPress={submit} testID="ce-routine-save" />
    </Card>
  );
}

export function RoutinesRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RoutinesScreen elderlyId={id} />;
}
