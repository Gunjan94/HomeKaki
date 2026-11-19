import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { now, todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { colors, spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, Chip, EmptyState, Pill, Row, Screen, SectionHeader, TextField, TranslatedText } from '@/core/ui';
import { Disclaimer } from '../components/Disclaimer';
import { Photo, PhotoField } from '../components/PhotoField';
import { daysOfSupply, doseStatus, isRunningLow, scheduledDoses, type DoseStatus } from '../domain/doses';
import { FOOD_TIMINGS, type FoodTiming, type Medication } from '../domain/types';
import { parseNumber } from '../format';
import { useProfile, useWritingLang } from '../hooks';
import { useCareElderly } from '../store';

const PRESET_TIMES = ['07:00', '08:00', '12:00', '13:00', '18:00', '20:00', '21:00'];
const STATUS_TONE: Record<DoseStatus, 'success' | 'neutral' | 'warning' | 'danger'> = {
  given: 'success', upcoming: 'neutral', due: 'warning', missed: 'danger',
};

/** ME2 + ME9 — schedule, mark Given per dose, stock and pharmacy restock. */
export function MedicinesScreen({ elderlyId }: { elderlyId: string }) {
  const { t } = useT('careElderly');
  const role = useCurrentRole();
  const profile = useProfile(elderlyId);
  const allMeds = useCareElderly((s) => s.medications);
  const meds = allMeds.filter((m) => m.elderlyId === elderlyId && m.active);
  return (
    <Screen title={t('medicines.title')} subtitle={profile?.name} testID="ce-medicines">
      <Stack.Screen options={{ title: t('medicines.title') }} />
      {meds.length === 0 ? <EmptyState icon="💊" message={t('medicines.empty')} /> : null}
      {meds.map((m) => <MedicineCard key={m.id} med={m} />)}
      {can(role, 'care.configure') ? <AddMedicineForm elderlyId={elderlyId} /> : null}
      <Disclaimer />
    </Screen>
  );
}

function MedicineCard({ med }: { med: Medication }) {
  const { t } = useT('careElderly');
  const role = useCurrentRole();
  const doses = useCareElderly((s) => s.doses);
  const markGiven = useCareElderly((s) => s.markGiven);
  const reportLow = useCareElderly((s) => s.reportLow);
  const refill = useCareElderly((s) => s.refill);
  const stopMedication = useCareElderly((s) => s.stopMedication);
  const [refillCount, setRefillCount] = useState('');
  const canLog = can(role, 'care.log');
  const at = now();
  const today = scheduledDoses([med], todayKey());
  const low = isRunningLow(med);
  const days = daysOfSupply(med);

  return (
    <Card testID={`ce-med-${med.id}`} tone={low ? 'warning' : 'default'}>
      <Row>
        <Photo uri={med.photoUri} label={t('medicines.photo')} />
        <View style={{ flex: 1, gap: 2 }}>
          <TranslatedText text={med.name} lang={med.lang} bold />
          <AppText muted>{med.dose} · {t(`food.${med.food}`)}</AppText>
        </View>
      </Row>
      <Row wrap>
        {today.map((d) => {
          const status = doseStatus(d, doses, at);
          if (status === 'given' || !canLog) {
            return <Pill key={d.key} tone={STATUS_TONE[status]} label={`${d.time} · ${t(`medicines.status.${status}`)}`} />;
          }
          return (
            <Button
              key={d.key}
              compact
              kind={status === 'missed' ? 'danger' : status === 'due' ? 'success' : 'secondary'}
              icon="✓"
              label={t('medicines.give', { time: d.time })}
              testID={`ce-give-${med.id}-${d.time}`}
              onPress={() => markGiven(med.id, d.dateKey, d.time)}
            />
          );
        })}
      </Row>
      {med.stock !== undefined ? (
        <Row wrap>
          <AppText variant="caption" muted testID={`ce-stock-${med.id}`}>
            {t('medicines.stock', { count: med.stock })}{days !== undefined ? ` · ${t('medicines.days', { count: days })}` : ''}
          </AppText>
          {low ? <Pill tone="warning" label={t('medicines.low')} /> : null}
          {med.restockRequestedAt ? <Pill tone="info" label={t('medicines.onShoppingList')} /> : null}
        </Row>
      ) : null}
      {canLog ? (
        <Row wrap>
          {!med.restockRequestedAt ? (
            <Button compact kind="secondary" icon="🛒" label={t('medicines.reportLow')} onPress={() => reportLow(med.id)} testID={`ce-low-${med.id}`} />
          ) : null}
          <View style={{ minWidth: 120 }}>
            <TextField label={t('medicines.refillCount')} value={refillCount} onChangeText={setRefillCount} keyboardType="number-pad" testID={`ce-refill-count-${med.id}`} />
          </View>
          <Button
            compact
            kind="ghost"
            label={t('medicines.refilled')}
            testID={`ce-refill-${med.id}`}
            onPress={() => {
              const n = parseNumber(refillCount);
              if (n !== undefined && refill(med.id, n).ok) setRefillCount('');
            }}
          />
        </Row>
      ) : null}
      {can(role, 'care.configure') ? (
        <Button compact kind="ghost" label={t('medicines.stop')} onPress={() => stopMedication(med.id)} testID={`ce-stop-${med.id}`} />
      ) : null}
    </Card>
  );
}

function AddMedicineForm({ elderlyId }: { elderlyId: string }) {
  const { t } = useT('careElderly');
  const lang = useWritingLang();
  const addMedication = useCareElderly((s) => s.addMedication);
  const [name, setName] = useState('');
  const [dose, setDose] = useState('');
  const [times, setTimes] = useState<readonly string[]>(['08:00']);
  const [custom, setCustom] = useState('');
  const [food, setFood] = useState<FoodTiming>('after');
  const [stock, setStock] = useState('');
  const [lowAt, setLowAt] = useState('');
  const [photoUri, setPhotoUri] = useState<string>();
  const [error, setError] = useState<string>();

  const toggle = (time: string) => setTimes(times.includes(time) ? times.filter((x) => x !== time) : [...times, time]);
  const submit = () => {
    const extra = custom.trim() ? [custom.trim()] : [];
    const res = addMedication(elderlyId, {
      name, lang, dose, times: [...times, ...extra], food, photoUri, stock: parseNumber(stock), lowAt: parseNumber(lowAt),
    });
    if (!res.ok) return setError(res.error);
    setName('');
    setDose('');
    setCustom('');
    setStock('');
    setLowAt('');
    setPhotoUri(undefined);
    setError(undefined);
  };

  return (
    <Card testID="ce-add-med">
      <SectionHeader title={t('medicines.add')} />
      <TextField label={t('medicines.name')} value={name} onChangeText={setName} testID="ce-med-name" />
      <TextField label={t('medicines.dose')} placeholder={t('medicines.doseHint')} value={dose} onChangeText={setDose} testID="ce-med-dose" />
      <AppText variant="caption" muted>{t('medicines.times')}</AppText>
      <Row wrap>
        {PRESET_TIMES.map((time) => (
          <Chip key={time} label={time} selected={times.includes(time)} onPress={() => toggle(time)} testID={`ce-time-${time}`} />
        ))}
      </Row>
      <TextField label={t('medicines.customTime')} placeholder="HH:mm" value={custom} onChangeText={setCustom} />
      <Row wrap>
        {FOOD_TIMINGS.map((f) => <Chip key={f} label={t(`food.${f}`)} selected={food === f} onPress={() => setFood(f)} testID={`ce-food-${f}`} />)}
      </Row>
      <TextField label={t('medicines.stockLabel')} value={stock} onChangeText={setStock} keyboardType="number-pad" testID="ce-med-stock" />
      <TextField label={t('medicines.lowAt')} value={lowAt} onChangeText={setLowAt} keyboardType="number-pad" testID="ce-med-lowat" />
      <AppText variant="caption" muted>{t('medicines.photo')}</AppText>
      <PhotoField uri={photoUri} onChange={setPhotoUri} />
      {error ? <AppText color={colors.danger} testID="ce-med-error">{t(error)}</AppText> : null}
      <View style={{ marginTop: spacing.sm }}>
        <Button icon="➕" label={t('medicines.add')} onPress={submit} testID="ce-med-save" />
      </View>
    </Card>
  );
}

export function MedicinesRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <MedicinesScreen elderlyId={id} />;
}
