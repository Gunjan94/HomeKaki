import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { colors, spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, Chip, EmptyState, IconTile, Screen, Sheet, StatusPill, TextField, TranslatedText } from '@/core/ui';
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
  const [adding, setAdding] = useState(false);
  const routines = all.filter((r) => r.elderlyId === elderlyId);
  const canConfigure = can(role, 'care.configure');
  return (
    <Screen
      title={t('routines.title')}
      subtitle={profile?.name}
      back
      testID="ce-routines"
      footer={canConfigure ? (
        <Button block size="lg" icon="plus" label={t('routines.add')} onPress={() => setAdding(true)} testID="ce-add-routine-open" />
      ) : undefined}
    >
      <Stack.Screen options={{ title: t('routines.title') }} />
      {routines.length === 0 ? <EmptyState icon="bath" tone="plum" message={t('routines.none')} testID="ce-routines-empty" /> : null}
      {routines.map((r) => <RoutineCard key={r.id} routine={r} />)}
      {canConfigure ? <AddRoutineSheet elderlyId={elderlyId} visible={adding} onClose={() => setAdding(false)} /> : null}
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
      <View style={styles.head}>
        <IconTile name={tpl.icon} tone={done ? 'success' : 'plum'} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText variant="headline">{t(`routines.kinds.${routine.kind}`)}</AppText>
          <AppText variant="subhead" muted>{routine.time ?? t('routines.anytime')}</AppText>
        </View>
        {done ? (
          <StatusPill tone="success" icon="check" label={t('routines.doneToday')} />
        ) : routine.taskId ? (
          <StatusPill tone="info" label={t('routines.inTasks')} />
        ) : null}
      </View>
      <Photo uri={routine.photoUri} label={t('routines.photo')} />
      <Steps kind={routine.kind} />
      {routine.note ? <TranslatedText variant="body" text={routine.note} lang={routine.lang} /> : null}
      <View style={styles.actions}>
        {!done && can(role, 'care.log') ? (
          <Button size="sm" kind="success" icon="check" label={t('routines.markDone')} onPress={() => markDone(routine.id)} testID={`ce-routine-done-${routine.id}`} />
        ) : null}
        {can(role, 'care.configure') ? (
          <Button size="sm" kind="ghost" icon="trash" label={t('common:actions.delete')} onPress={() => removeRoutine(routine.id)} testID={`ce-routine-delete-${routine.id}`} />
        ) : null}
      </View>
    </Card>
  );
}

function Steps({ kind }: { kind: RoutineKind }) {
  const { t } = useT('careElderly');
  return (
    <View style={styles.steps}>
      {ROUTINE_TEMPLATES[kind].stepKeys.map((k, i) => (
        <View key={k} style={styles.step}>
          <AppText variant="caption" weight="semibold" muted tabular style={styles.stepNo}>{i + 1}</AppText>
          <AppText variant="body" style={{ flex: 1 }}>{t(`routines.steps.${kind}.${k}`)}</AppText>
        </View>
      ))}
    </View>
  );
}

function AddRoutineSheet({ elderlyId, visible, onClose }: { elderlyId: string; visible: boolean; onClose: () => void }) {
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
    onClose();
  };
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('routines.add')}
      icon="bath"
      tone="plum"
      testID="ce-add-routine"
      footer={<Button block size="lg" label={t('routines.add')} onPress={submit} testID="ce-routine-save" />}
    >
      <AppText variant="caption" muted>{t('routines.templates')}</AppText>
      <View style={styles.chips}>
        {ROUTINE_KINDS.map((k) => (
          <Chip key={k} icon={ROUTINE_TEMPLATES[k].icon} label={t(`routines.kinds.${k}`)} selected={kind === k} onPress={() => choose(k)} testID={`ce-rkind-${k}`} />
        ))}
      </View>
      <Steps kind={kind} />
      <TextField label={t('appointments.time')} placeholder="HH:mm" value={time} onChangeText={setTime} testID="ce-routine-time" />
      <TextField label={t('routines.note')} value={note} onChangeText={setNote} multiline testID="ce-routine-note" />
      <AppText variant="caption" muted>{t('routines.photo')}</AppText>
      <PhotoField uri={photoUri} onChange={setPhotoUri} />
      {error ? <AppText color={colors.danger}>{t(error)}</AppText> : null}
    </Sheet>
  );
}

export function RoutinesRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RoutinesScreen elderlyId={id} />;
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  steps: { gap: spacing.xs },
  step: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  stepNo: { width: 16, textAlign: 'right', marginTop: 2 },
});
