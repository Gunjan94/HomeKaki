import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { now, todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { colors, spacing } from '@/core/theme/tokens';
import { AppText, Button, Chip, EmptyState, ListGroup, ListRow, Screen, SectionHeader, Sheet, TextField } from '@/core/ui';
import { Disclaimer } from '../components/Disclaimer';
import { DoseList } from '../components/DoseList';
import { MedicineStockCard } from '../components/MedicineStockCard';
import { Photo, PhotoField } from '../components/PhotoField';
import { todaysDoses } from '../domain/summary';
import { FOOD_TIMINGS, type FoodTiming, type Medication } from '../domain/types';
import { parseNumber } from '../format';
import { useProfile, useWritingLang } from '../hooks';
import { useCareElderly } from '../store';

const PRESET_TIMES = ['07:00', '08:00', '12:00', '13:00', '18:00', '20:00', '21:00'];

/** ME2 + ME9 — today's doses, stock per medicine, refill and stop in a sheet. */
export function MedicinesScreen({ elderlyId }: { elderlyId: string }) {
  const { t } = useT('careElderly');
  const role = useCurrentRole();
  const profile = useProfile(elderlyId);
  const allMeds = useCareElderly((s) => s.medications);
  const doseRecords = useCareElderly((s) => s.doses);
  const [openId, setOpenId] = useState<string>();
  const [adding, setAdding] = useState(false);
  const meds = allMeds.filter((m) => m.elderlyId === elderlyId && m.active);
  const doses = todaysDoses(meds, doseRecords, elderlyId, todayKey(), now());
  const opened = meds.find((m) => m.id === openId);
  const canConfigure = can(role, 'care.configure');

  return (
    <Screen
      title={t('medicines.title')}
      subtitle={profile?.name}
      back
      testID="ce-medicines"
      footer={canConfigure ? (
        <Button block size="lg" icon="plus" label={t('medicines.add')} onPress={() => setAdding(true)} testID="ce-add-med-open" />
      ) : undefined}
    >
      <Stack.Screen options={{ title: t('medicines.title') }} />
      {meds.length === 0 ? <EmptyState icon="pill" tone="plum" message={t('medicines.empty')} testID="ce-med-empty" /> : null}

      {doses.total > 0 ? (
        <View style={styles.section}>
          <SectionHeader title={t('ui.todaysMedicines')} count={t('ui.givenOf', { given: doses.given, total: doses.total })} />
          <DoseList rows={doses.rows} testID="ce-med-doses" />
        </View>
      ) : null}

      {meds.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title={t('medicines.title')} count={t('ui.activeCount', { count: meds.length })} />
          {meds.map((m) => (
            <View key={m.id} testID={`ce-med-${m.id}`}>
              <MedicineStockCard med={m} onPress={() => setOpenId(m.id)} />
            </View>
          ))}
        </View>
      ) : null}
      <Disclaimer />

      {opened ? <MedicineSheet med={opened} onClose={() => setOpenId(undefined)} /> : null}
      {canConfigure ? <AddMedicineSheet elderlyId={elderlyId} visible={adding} onClose={() => setAdding(false)} /> : null}
    </Screen>
  );
}

function MedicineSheet({ med, onClose }: { med: Medication; onClose: () => void }) {
  const { t } = useT('careElderly');
  const role = useCurrentRole();
  const reportLow = useCareElderly((s) => s.reportLow);
  const refill = useCareElderly((s) => s.refill);
  const stopMedication = useCareElderly((s) => s.stopMedication);
  const [refillCount, setRefillCount] = useState('');
  const canLog = can(role, 'care.log');
  const save = () => {
    const n = parseNumber(refillCount);
    if (n !== undefined && refill(med.id, n).ok) {
      setRefillCount('');
      onClose();
    }
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title={med.name}
      subtitle={`${med.dose} · ${med.times.join(' & ')} · ${t(`food.${med.food}`)}`}
      icon="pill"
      tone="plum"
      testID={`ce-med-sheet-${med.id}`}
      footer={canLog ? (
        <Button block size="lg" label={t('medicines.refilled')} onPress={save} testID={`ce-refill-${med.id}`} />
      ) : undefined}
    >
      <Photo uri={med.photoUri} label={t('medicines.photo')} />
      {canLog ? (
        <TextField
          label={t('medicines.refillCount')}
          value={refillCount}
          onChangeText={setRefillCount}
          keyboardType="number-pad"
          testID={`ce-refill-count-${med.id}`}
        />
      ) : null}
      <ListGroup>
        {canLog && !med.restockRequestedAt ? (
          <ListRow icon="cart" tone="teal" title={t('ui.addToList')} onPress={() => reportLow(med.id)} testID={`ce-sheet-low-${med.id}`} />
        ) : null}
        {can(role, 'care.configure') ? (
          <ListRow
            icon="x-circle"
            tone="danger"
            title={t('medicines.stop')}
            onPress={() => {
              stopMedication(med.id);
              onClose();
            }}
            testID={`ce-stop-${med.id}`}
          />
        ) : null}
      </ListGroup>
    </Sheet>
  );
}

function AddMedicineSheet({ elderlyId, visible, onClose }: { elderlyId: string; visible: boolean; onClose: () => void }) {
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
    setTimes(['08:00']);
    setCustom('');
    setStock('');
    setLowAt('');
    setPhotoUri(undefined);
    setError(undefined);
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('medicines.add')}
      icon="pill"
      tone="plum"
      testID="ce-add-med"
      footer={<Button block size="lg" label={t('medicines.add')} onPress={submit} testID="ce-med-save" />}
    >
      <TextField label={t('medicines.name')} value={name} onChangeText={setName} testID="ce-med-name" />
      <TextField label={t('medicines.dose')} placeholder={t('medicines.doseHint')} value={dose} onChangeText={setDose} testID="ce-med-dose" />
      <AppText variant="caption" muted>{t('medicines.times')}</AppText>
      <View style={styles.chips}>
        {PRESET_TIMES.map((time) => (
          <Chip key={time} label={time} selected={times.includes(time)} onPress={() => toggle(time)} testID={`ce-time-${time}`} />
        ))}
      </View>
      <TextField label={t('medicines.customTime')} placeholder="HH:mm" value={custom} onChangeText={setCustom} />
      <View style={styles.chips}>
        {FOOD_TIMINGS.map((f) => <Chip key={f} label={t(`food.${f}`)} selected={food === f} onPress={() => setFood(f)} testID={`ce-food-${f}`} />)}
      </View>
      <TextField label={t('medicines.stockLabel')} value={stock} onChangeText={setStock} keyboardType="number-pad" testID="ce-med-stock" />
      <TextField label={t('medicines.lowAt')} value={lowAt} onChangeText={setLowAt} keyboardType="number-pad" testID="ce-med-lowat" />
      <AppText variant="caption" muted>{t('medicines.photo')}</AppText>
      <PhotoField uri={photoUri} onChange={setPhotoUri} testID="ce-med-photo" />
      {error ? <AppText color={colors.danger} testID="ce-med-error">{t(error)}</AppText> : null}
    </Sheet>
  );
}

export function MedicinesRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <MedicinesScreen elderlyId={id} />;
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
