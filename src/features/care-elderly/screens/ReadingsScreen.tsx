import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { useT } from '@/core/i18n';
import { JourneyTarget } from '@/core/journey/JourneyTarget';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { colors, spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, Chip, EmptyState, ListGroup, ListRow, Row, Screen, SectionHeader, StatusPill, TextField, type PillTone } from '@/core/ui';
import { Disclaimer } from '../components/Disclaimer';
import { TrendChart } from '../components/TrendChart';
import { READING_ICONS, UNITS, checkReading, formatReading, primaryRange, seriesFor, type RangeStatus } from '../domain/readings';
import { READING_KINDS, type ElderlyProfile, type Range, type ReadingKind, type Thresholds } from '../domain/types';
import { formatDay, parseNumber } from '../format';
import { useProfile } from '../hooks';
import { useCareElderly } from '../store';

const TONE: Record<RangeStatus, PillTone> = { ok: 'success', low: 'warning', high: 'danger' };

/** ME5 — log readings, trend chart, family-set limits that alert when crossed. */
export function ReadingsScreen({ elderlyId, initialKind }: { elderlyId: string; initialKind?: ReadingKind }) {
  const { t, i18n } = useT('careElderly');
  const role = useCurrentRole();
  const profile = useProfile(elderlyId);
  const readings = useCareElderly((s) => s.readings);
  const addReading = useCareElderly((s) => s.addReading);
  const [kind, setKind] = useState<ReadingKind>(initialKind ?? 'bp');
  const [value, setValue] = useState('');
  const [value2, setValue2] = useState('');
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<RangeStatus>();

  if (!profile) return <Screen back><EmptyState icon="search" message={t('errors.notFound')} /></Screen>;
  const series = seriesFor(readings, elderlyId, kind);
  const latest = [...series].reverse().slice(0, 5);
  const submit = () => {
    const v = parseNumber(value);
    if (v === undefined) return setError('errors.reading');
    const res = addReading(elderlyId, { kind, value: v, value2: kind === 'bp' ? parseNumber(value2) : undefined });
    if (!res.ok) return setError(res.error);
    setError(undefined);
    setResult(res.value);
    setValue('');
    setValue2('');
  };

  return (
    <Screen title={t('readings.title')} subtitle={profile.name} back testID="ce-readings">
      <Stack.Screen options={{ title: t('readings.title') }} />
      <Row wrap>
        {READING_KINDS.map((k) => (
          <Chip key={k} icon={READING_ICONS[k]} label={t(`readings.kinds.${k}`)} selected={kind === k}
            onPress={() => { setKind(k); setResult(undefined); }} testID={`ce-rk-${k}`} />
        ))}
      </Row>
      {can(role, 'care.log') ? (
        <Card testID="ce-add-reading">
          <Row>
            <View style={{ flex: 1 }}>
              <TextField label={kind === 'bp' ? t('readings.systolic') : `${t(`readings.kinds.${kind}`)} (${UNITS[kind]})`}
                value={value} onChangeText={setValue} keyboardType="decimal-pad" testID="ce-reading-value" />
            </View>
            {kind === 'bp' ? (
              <View style={{ flex: 1 }}>
                <TextField label={t('readings.diastolic')} value={value2} onChangeText={setValue2} keyboardType="decimal-pad" testID="ce-reading-value2" />
              </View>
            ) : null}
          </Row>
          {error ? <AppText color={colors.danger} testID="ce-reading-error">{t(error)}</AppText> : null}
          <JourneyTarget id="elderly.reading.add">
            <Button block size="lg" icon="check" label={t('readings.save')} onPress={submit} testID="ce-reading-save" />
          </JourneyTarget>
          {result ? (
            <Card tone={result === 'ok' ? 'success' : 'danger'} padded>
              <AppText testID="ce-reading-result" weight="semibold" color={result === 'ok' ? colors.success : colors.danger}>
                {t(`readings.result.${result}`)}
              </AppText>
            </Card>
          ) : null}
        </Card>
      ) : null}
      <Card>
        <SectionHeader title={t('readings.trend')} />
        {series.length === 0 ? (
          <AppText muted>{t('readings.none')}</AppText>
        ) : (
          <TrendChart
            testID="ce-chart"
            label={t('readings.chartLabel', { kind: t(`readings.kinds.${kind}`), count: series.length })}
            data={series.map((r) => ({ t: new Date(r.at).getTime(), v: r.value, v2: r.value2 }))}
            band={primaryRange(kind, profile.thresholds)}
          />
        )}
      </Card>
      {latest.length ? (
        <ListGroup>
          {latest.map((r) => {
            const status = checkReading(r, profile.thresholds);
            return (
              <ListRow key={r.id} icon={READING_ICONS[r.kind]} tone="plum" title={formatReading(r)} subtitle={formatDay(r.at, i18n.language)}
                right={<StatusPill tone={TONE[status]} label={t(`readings.status.${status}`)} />} />
            );
          })}
        </ListGroup>
      ) : null}
      <ThresholdsCard profile={profile} kind={kind} editable={can(role, 'care.configure')} />
      <Disclaimer />
    </Screen>
  );
}

const rangeText = (r: Range) => `${r.min ?? '—'} – ${r.max ?? '—'}`;

function ThresholdsCard({ profile, kind, editable }: { profile: ElderlyProfile; kind: ReadingKind; editable: boolean }) {
  const { t } = useT('careElderly');
  const setThresholds = useCareElderly((s) => s.setThresholds);
  const keys: (keyof Thresholds)[] = kind === 'bp' ? ['bpSys', 'bpDia'] : [kind];
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const field = (k: keyof Thresholds, end: 'min' | 'max') => draft[`${k}.${end}`] ?? String(profile.thresholds[k][end] ?? '');
  const save = () => {
    const next: Thresholds = {
      ...profile.thresholds,
      ...Object.fromEntries(keys.map((k) => [k, { min: parseNumber(field(k, 'min')), max: parseNumber(field(k, 'max')) }])),
    };
    const res = setThresholds(profile.id, next);
    setError(res.ok ? undefined : res.error);
    setSaved(res.ok);
  };
  return (
    <Card tone="muted" testID="ce-thresholds">
      <SectionHeader title={t('readings.limits')} />
      <AppText variant="caption" muted>{t('readings.limitsHint')}</AppText>
      {keys.map((k) => (
        <View key={k} style={{ gap: spacing.xs }}>
          <AppText bold>{t(`readings.limitKeys.${k}`)} · {rangeText(profile.thresholds[k])}</AppText>
          {editable ? (
            <Row>
              <View style={{ flex: 1 }}>
                <TextField label={t('readings.min')} value={field(k, 'min')} keyboardType="decimal-pad" testID={`ce-th-${k}-min`}
                  onChangeText={(v) => { setDraft({ ...draft, [`${k}.min`]: v }); setSaved(false); }} />
              </View>
              <View style={{ flex: 1 }}>
                <TextField label={t('readings.max')} value={field(k, 'max')} keyboardType="decimal-pad" testID={`ce-th-${k}-max`}
                  onChangeText={(v) => { setDraft({ ...draft, [`${k}.max`]: v }); setSaved(false); }} />
              </View>
            </Row>
          ) : null}
        </View>
      ))}
      {error ? <AppText color={colors.danger}>{t(error)}</AppText> : null}
      {editable ? <Button kind="secondary" label={t('readings.saveLimits')} onPress={save} testID="ce-th-save" /> : null}
      {saved ? <StatusPill tone="success" icon="check" label={t('readings.limitsSaved')} /> : null}
    </Card>
  );
}

export function ReadingsRoute() {
  const { id, kind } = useLocalSearchParams<{ id: string; kind?: string }>();
  const initialKind = READING_KINDS.find((k) => k === kind);
  return <ReadingsScreen elderlyId={id} initialKind={initialKind} />;
}
