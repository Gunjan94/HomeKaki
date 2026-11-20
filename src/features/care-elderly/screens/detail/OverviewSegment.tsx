import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { now, toDateKey, todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { ramp, semantic, spacing } from '@/core/theme/tokens';
import { ListGroup, ListRow, SectionHeader, StatusPill } from '@/core/ui';
import { ContactRows } from '../../components/ContactRows';
import { MetricTile } from '../../components/MetricTile';
import { NeedsHelpButton } from '../../components/NeedsHelpButton';
import { ProgressBar } from '../../components/ProgressBar';
import { Sparkline } from '../../components/Sparkline';
import { ROUTINE_TEMPLATES } from '../../domain/routines';
import { comingUp, lastUpdate, latestReading, todaysDoses, todaysWellbeing, type LatestReading } from '../../domain/summary';
import type { ElderlyProfile, ReadingKind } from '../../domain/types';
import { formatDateTime, toTime } from '../../format';
import { useCareElderly } from '../../store';
import type { Segment } from './types';

export function OverviewSegment({ profile, onSegment }: { profile: ElderlyProfile; onSegment: (s: Segment) => void }) {
  const { t, i18n } = useT('careElderly');
  const role = useCurrentRole();
  const s = useCareElderly();
  const at = now();
  const dateKey = todayKey();
  const id = profile.id;
  const doses = todaysDoses(s.medications, s.doses, id, dateKey, at);
  const bp = latestReading(s.readings, id, 'bp', profile.thresholds);
  const sugar = latestReading(s.readings, id, 'sugar', profile.thresholds);
  const wb = todaysWellbeing(s.wellbeing, id, dateKey);
  const updated = lastUpdate(s, id, dateKey, toDateKey);
  const next = comingUp({ doses, routines: s.routines, routineDone: s.routineDone, appointments: s.appointments, elderlyId: id, dateKey, at });
  const go = (sub: string) => router.push(`/care-elderly/${id}/${sub}` as never);
  const helpFirst = role === 'helper' && can(role, 'care.emergency');
  const helpLast = !helpFirst && can(role, 'care.emergency');

  const reading = (kind: ReadingKind, r: LatestReading | undefined) => {
    const value = r ? (kind === 'bp' ? `${r.reading.value}/${r.reading.value2 ?? '—'}` : String(r.reading.value)) : '—';
    const status = r ? `${t(`readings.status.${r.status}`)} · ${toTime(r.reading.at)}` : t('readings.none');
    return { value, status, state: !r ? ('none' as const) : r.status === 'ok' ? ('ok' as const) : ('alert' as const) };
  };
  const bpView = reading('bp', bp);
  const sugarView = reading('sugar', sugar);
  const level = (v?: number) => (v ? t(`wellbeing.levels.${v}`) : '—');

  return (
    <View style={styles.wrap} testID="ce-overview">
      {helpFirst ? <NeedsHelpButton elderlyId={id} /> : null}

      <View style={styles.section}>
        <SectionHeader title={t('detail.today')} count={updated ? t('ui.updated', { time: toTime(updated) }) : undefined} />
        <View style={styles.grid}>
          <MetricTile
            icon="pill"
            tone="plum"
            label={t('medicines.title')}
            value={`${doses.given}/${doses.total}`}
            unit={t('ui.doses')}
            state={doses.missed ? 'alert' : 'ok'}
            status={doses.missed ? t('medicines.missedCount', { count: doses.missed }) : t('ui.onTrack')}
            onPress={() => onSegment('schedule')}
            testID="ce-metric-meds"
          >
            <ProgressBar value={doses.given} max={doses.total} color={ramp.plum[500]} />
          </MetricTile>
          <MetricTile
            icon="pulse"
            tone="plum"
            label={t('readings.kinds.bp')}
            value={bpView.value}
            unit="mmHg"
            state={bpView.state}
            status={bpView.status}
            onPress={() => go('readings?kind=bp')}
            testID="ce-metric-bp"
          >
            {bp ? <Sparkline values={bp.trend} color={ramp.plum[500]} alertColor={semantic.danger.fill} alertLast={bp.status !== 'ok'} /> : null}
          </MetricTile>
        </View>
        <View style={styles.grid}>
          <MetricTile
            icon="drop"
            tone="plum"
            label={t('readings.kinds.sugar')}
            value={sugarView.value}
            unit="mmol/L"
            state={sugarView.state}
            status={sugarView.status}
            onPress={() => go('readings?kind=sugar')}
            testID="ce-metric-sugar"
          >
            {sugar ? <Sparkline values={sugar.trend} color={ramp.plum[500]} alertColor={semantic.danger.fill} alertLast={sugar.status !== 'ok'} /> : null}
          </MetricTile>
          <MetricTile
            icon="smile"
            tone="amber"
            label={t('ui.wellbeing')}
            value={level(wb?.mood)}
            state={wb?.incident ? 'alert' : wb ? 'ok' : 'none'}
            status={
              wb?.incident
                ? t(`wellbeing.incidents.${wb.incident.kind}`)
                : wb
                  ? `${t('wellbeing.sleep')}: ${level(wb.sleep)} · ${t('wellbeing.appetite')}: ${level(wb.appetite)}`
                  : t('ui.notChecked')
            }
            onPress={() => onSegment('log')}
            testID="ce-metric-wellbeing"
          />
        </View>
      </View>

      <View style={styles.section}>
        <SectionHeader title={t('ui.comingUp')} />
        <ListGroup testID="ce-coming-up">
          {next.length === 0 ? <ListRow icon="check-circle" tone="success" title={t('ui.nothingLater')} /> : null}
          {next.map((c) => {
            if (c.kind === 'dose') {
              const { med, dose, status } = c.row;
              return (
                <ListRow
                  key={c.key}
                  icon="pill"
                  tone="plum"
                  title={med.name}
                  subtitle={`${dose.time} · ${med.dose} · ${t(`food.${med.food}`)}`}
                  right={<StatusPill tone={status === 'due' ? 'warning' : 'neutral'} icon="clock" label={t(`medicines.status.${status}`)} />}
                  onPress={() => onSegment('schedule')}
                />
              );
            }
            if (c.kind === 'routine') {
              return (
                <ListRow
                  key={c.key}
                  icon={ROUTINE_TEMPLATES[c.routine.kind].icon}
                  tone="plum"
                  title={t(`routines.kinds.${c.routine.kind}`)}
                  subtitle={[c.routine.time ?? t('routines.anytime'), c.routine.note].filter(Boolean).join(' · ')}
                  onPress={() => go('routines')}
                />
              );
            }
            const a = c.appointment;
            return (
              <ListRow
                key={c.key}
                icon="medical"
                tone="sky"
                title={a.clinicName}
                subtitle={[formatDateTime(a.at, i18n.language), a.transport].filter(Boolean).join(' · ')}
                onPress={() => go('appointments')}
                testID="ce-go-appointments"
              />
            );
          })}
        </ListGroup>
      </View>

      {profile.contacts.doctorName || profile.contacts.clinicName ? (
        <View style={styles.section}>
          <SectionHeader title={t('ui.doctor')} />
          <ContactRows contacts={profile.contacts} />
        </View>
      ) : null}

      {helpLast ? <NeedsHelpButton elderlyId={id} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xl },
  section: { gap: spacing.sm },
  grid: { flexDirection: 'row', gap: 10 },
});
