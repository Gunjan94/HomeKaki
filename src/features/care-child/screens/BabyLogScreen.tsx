import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { now, todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, Chip, EmptyState, ListGroup, ListRow, Screen, SectionHeader, StatusPill, TextField, type IconName } from '@/core/ui';
import { Message, resultMessage } from '../components/form';
import { useCareBack } from '../components/nav';
import { useActor } from '../components/use-actor';
import { dailyTotals, openNap, type BabyLog } from '../domain/baby-log';
import { isBaby } from '../domain/profile';
import { dateKeyOf, hhmm } from '../domain/time';
import { useCareChild } from '../store';

const FEED_ML = [60, 90, 120, 150, 180];
const RECENT = 10;

function describe(t: (k: string, v?: Record<string, unknown>) => string, l: BabyLog): { icon: IconName; title: string } {
  switch (l.kind) {
    case 'feed': return { icon: 'drop', title: t('baby.feedMl', { ml: l.ml }) };
    case 'diaper': return { icon: 'sparkle', title: l.wet && l.dirty ? t('baby.both') : l.wet ? t('baby.wet') : t('baby.dirty') };
    case 'nap': return { icon: 'moon', title: `${t('baby.nap')} ${hhmm(new Date(l.at))}–${l.endAt ? hhmm(new Date(l.endAt)) : '…'}` };
    case 'temperature': return { icon: 'pulse', title: `${l.celsius.toFixed(1)}°C` };
  }
}

/** MC6 — one-tap baby log with today's totals. */
export function BabyLogScreen() {
  const { t } = useT('careChild');
  const tr = (k: string, v?: Record<string, unknown>) => t(k, v ?? {});
  const params = useLocalSearchParams<{ childId?: string }>();
  const actor = useActor();
  const back = useCareBack();
  const s = useCareChild(useShallow((x) => ({ children: x.children, logs: x.babyLogs, log: x.logBaby, endNap: x.endNap })));
  const today = todayKey();
  const babies = s.children.filter((c) => isBaby(c.dateOfBirth, today));
  const [childId, setChildId] = useState(params.childId ?? babies[0]?.id ?? '');
  const [temp, setTemp] = useState('');
  const [msg, setMsg] = useState<{ text: string | null; tone: 'info' | 'error' }>({ text: null, tone: 'info' });
  const child = s.children.find((c) => c.id === childId);
  const canLog = can(actor.role, 'care.log');

  if (!child) {
    return (
      <Screen back={back.label} onBack={back.onBack} title={t('baby.title')}>
        <Stack.Screen options={{ title: t('baby.title') }} />
        <EmptyState icon="user" tone="sand" message={t('list.empty')} />
      </Screen>
    );
  }

  const totals = dailyTotals(s.logs, child.id, today, now());
  const nap = openNap(s.logs, child.id);
  const recent = s.logs.filter((l) => l.childId === child.id && dateKeyOf(l.at) === today).slice(0, RECENT);
  const run = (entry: unknown) => {
    const r = s.log(child.id, entry, actor);
    setMsg(r.ok ? { text: t('baby.logged'), tone: 'info' } : { text: resultMessage(t, r), tone: 'error' });
    return r.ok;
  };

  return (
    <Screen back={back.label} onBack={back.onBack} title={t('baby.title')} subtitle={child.name} testID="cc-baby-log">
      <Stack.Screen options={{ title: `${t('baby.title')} · ${child.name}` }} />
      {babies.length > 1 ? (
        <View style={styles.row}>
          {babies.map((b) => <Chip key={b.id} label={b.name} selected={b.id === childId} onPress={() => setChildId(b.id)} />)}
        </View>
      ) : null}
      <SectionHeader title={t('baby.totals')} right={totals.fever ? <StatusPill tone="danger" icon="alert" label={t('baby.fever')} /> : undefined} />
      <ListGroup testID="cc-baby-totals">
        <ListRow icon="drop" tone="sky" title={t('baby.feed')} right={<AppText variant="callout" tabular testID="cc-total-feeds">{t('baby.totalFeeds', { count: totals.feeds, ml: totals.feedMl })}</AppText>} />
        <ListRow icon="sparkle" tone="amber" title={t('baby.diaper')} right={<AppText variant="callout" tabular testID="cc-total-diapers">{t('baby.totalDiapers', { wet: totals.wet, dirty: totals.dirty })}</AppText>} />
        <ListRow icon="moon" tone="plum" title={t('baby.nap')} right={<AppText variant="callout" tabular>{t('baby.totalNaps', { count: totals.naps, minutes: totals.napMinutes })}</AppText>} />
        {totals.maxTemperature !== undefined ? (
          <ListRow icon="pulse" tone={totals.fever ? 'danger' : 'sand'} title={t('baby.temperature')} right={<AppText variant="callout" tabular>{t('baby.totalTemp', { temp: totals.maxTemperature.toFixed(1) })}</AppText>} />
        ) : null}
      </ListGroup>
      <Message text={msg.text} tone={msg.tone} />
      {canLog ? (
        <>
          <SectionHeader title={t('baby.feed')} icon="drop" />
          <View style={styles.row}>
            {FEED_ML.map((ml) => (
              <Button key={ml} kind="secondary" label={t('baby.feedMl', { ml })} onPress={() => run({ kind: 'feed', ml })} testID={`cc-feed-${ml}`} />
            ))}
          </View>
          <SectionHeader title={t('baby.diaper')} icon="sparkle" />
          <View style={styles.row}>
            <Button kind="secondary" label={t('baby.wet')} onPress={() => run({ kind: 'diaper', wet: true, dirty: false })} testID="cc-diaper-wet" />
            <Button kind="secondary" label={t('baby.dirty')} onPress={() => run({ kind: 'diaper', wet: false, dirty: true })} testID="cc-diaper-dirty" />
            <Button kind="secondary" label={t('baby.both')} onPress={() => run({ kind: 'diaper', wet: true, dirty: true })} />
          </View>
          <SectionHeader title={t('baby.nap')} icon="moon" />
          {nap ? <AppText variant="subhead" muted>{t('baby.napping', { time: hhmm(new Date(nap.at)) })}</AppText> : null}
          {nap
            ? <Button kind="primary" block icon="sun" label={t('baby.napEnd')} onPress={() => s.endNap(child.id, actor)} testID="cc-nap-end" />
            : <Button kind="secondary" block icon="moon" label={t('baby.napStart')} onPress={() => run({ kind: 'nap' })} testID="cc-nap-start" />}
          <SectionHeader title={t('baby.temperature')} icon="pulse" />
          <Card>
            <TextField label={t('fields.celsius')} value={temp} onChangeText={setTemp} keyboardType="decimal-pad" placeholder="37.0" testID="cc-temp" />
            <Button kind="secondary" block label={t('baby.logTemp')} onPress={() => { if (run({ kind: 'temperature', celsius: Number(temp.replace(',', '.')) })) setTemp(''); }} testID="cc-temp-log" />
          </Card>
        </>
      ) : null}
      <SectionHeader title={t('baby.recent')} />
      {recent.length === 0 ? (
        <Card padded={false}><EmptyState icon="clock" tone="sand" message={t('baby.none')} /></Card>
      ) : (
        <ListGroup>
          {recent.map((l) => {
            const d = describe(tr, l);
            return <ListRow key={l.id} icon={d.icon} tone="sky" title={d.title} value={hhmm(new Date(l.at))} />;
          })}
        </ListGroup>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm } });
