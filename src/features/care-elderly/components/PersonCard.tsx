import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { now, todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { ramp, spacing } from '@/core/theme/tokens';
import { AppText, Avatar, Card, Chip, Icon } from '@/core/ui';
import { upcomingAppointments } from '../domain/appointments';
import { latestReading, todaysDoses } from '../domain/summary';
import type { ElderlyProfile } from '../domain/types';
import { useCareElderly } from '../store';

/** One card per person on the Care tab: who they are, and today's medicines, blood pressure and next visit. */
export function PersonCard({ profile }: { profile: ElderlyProfile }) {
  const { t, i18n } = useT('careElderly');
  const medications = useCareElderly((s) => s.medications);
  const doses = useCareElderly((s) => s.doses);
  const readings = useCareElderly((s) => s.readings);
  const appointments = useCareElderly((s) => s.appointments);
  const at = now();
  const meds = todaysDoses(medications, doses, profile.id, todayKey(), at);
  const bp = latestReading(readings, profile.id, 'bp', profile.thresholds);
  const next = upcomingAppointments(appointments, profile.id, at)[0];
  return (
    <Card
      elevation={2}
      onPress={() => router.push(`/care-elderly/${profile.id}` as never)}
      accessibilityLabel={`${profile.name}, ${t('ui.medsOf', { given: meds.given, total: meds.total })}`}
      testID={`ce-section-${profile.id}`}
      style={styles.card}
    >
      <View style={styles.head}>
        <Avatar name={profile.name} role="viewer" size={52} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText variant="headline">{profile.name}</AppText>
          {profile.conditions.length ? (
            <AppText variant="subhead" muted numberOfLines={1}>{profile.conditions.slice(0, 2).join(' · ')}</AppText>
          ) : null}
        </View>
        <Icon name="chev-r" size={20} color={ramp.sand[400]} />
      </View>
      <View style={styles.chips}>
        {meds.total > 0 ? (
          meds.missed > 0 ? (
            <Chip tone="danger" icon="pill" label={t('medicines.missedCount', { count: meds.missed })} />
          ) : (
            <Chip tone="success" icon="pill" label={t('ui.medsOf', { given: meds.given, total: meds.total })} />
          )
        ) : null}
        {bp ? (
          <Chip
            tone={bp.status === 'ok' ? 'plum' : 'danger'}
            icon="pulse"
            label={t('ui.bpChip', { value: `${bp.reading.value}/${bp.reading.value2 ?? '—'}` })}
          />
        ) : null}
        {next ? (
          <Chip
            tone="sky"
            icon="calendar"
            label={`${t(`appointments.places.${next.place}`)} · ${new Date(next.at).toLocaleDateString(i18n.language, { weekday: 'short' })}`}
          />
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.lg, gap: 14 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
