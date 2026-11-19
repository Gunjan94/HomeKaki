import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Linking, View } from 'react-native';

import { now, todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, EmptyState, ListRow, Pill, Row, Screen, SectionHeader, TranslatedText } from '@/core/ui';
import { Disclaimer } from '../components/Disclaimer';
import { NeedsHelpButton } from '../components/NeedsHelpButton';
import { WellbeingCard } from '../components/WellbeingCard';
import { upcomingAppointments } from '../domain/appointments';
import { doseStatus, scheduledDoses } from '../domain/doses';
import type { ElderlyProfile } from '../domain/types';
import { formatDateTime } from '../format';
import { useProfile } from '../hooks';
import { useCareElderly } from '../store';

export function ElderlyDetailScreen({ elderlyId }: { elderlyId: string }) {
  const { t, i18n } = useT('careElderly');
  const role = useCurrentRole();
  const profile = useProfile(elderlyId);
  const medications = useCareElderly((s) => s.medications);
  const doses = useCareElderly((s) => s.doses);
  const appointments = useCareElderly((s) => s.appointments);
  if (!profile) {
    return (
      <Screen>
        <EmptyState icon="🔍" message={t('errors.notFound')} />
      </Screen>
    );
  }
  const today = scheduledDoses(medications.filter((m) => m.elderlyId === elderlyId), todayKey());
  const at = now();
  const given = today.filter((d) => doseStatus(d, doses, at) === 'given').length;
  const missed = today.filter((d) => doseStatus(d, doses, at) === 'missed').length;
  const next = upcomingAppointments(appointments, elderlyId, at)[0];
  const go = (sub: string) => router.push(`/care-elderly/${elderlyId}/${sub}` as never);

  return (
    <Screen title={`${profile.avatarEmoji} ${profile.name}`} testID="ce-detail">
      <Stack.Screen options={{ title: profile.name }} />
      {can(role, 'care.emergency') ? <NeedsHelpButton elderlyId={elderlyId} /> : null}
      <ProfileCard profile={profile} canEdit={can(role, 'care.configure')} />
      <Card>
        <SectionHeader title={t('detail.today')} />
        <ListRow
          icon="💊"
          title={t('medicines.title')}
          subtitle={t('detail.dosesGiven', { given, total: today.length })}
          right={missed > 0 ? <Pill tone="danger" label={t('medicines.missedCount', { count: missed })} /> : undefined}
          onPress={() => go('medicines')}
          testID="ce-go-medicines"
        />
        <ListRow icon="🍲" title={t('meals.title')} subtitle={t('meals.subtitle')} onPress={() => go('meals')} testID="ce-go-meals" />
        <ListRow icon="🩺" title={t('readings.title')} subtitle={t('readings.subtitle')} onPress={() => go('readings')} testID="ce-go-readings" />
        <ListRow
          icon="🏥"
          title={t('appointments.title')}
          subtitle={next ? `${next.clinicName} · ${formatDateTime(next.at, i18n.language)}` : t('appointments.none')}
          onPress={() => go('appointments')}
          testID="ce-go-appointments"
        />
        <ListRow icon="🛁" title={t('routines.title')} subtitle={t('routines.subtitle')} onPress={() => go('routines')} testID="ce-go-routines" />
      </Card>
      <WellbeingCard elderlyId={elderlyId} />
      <Disclaimer />
    </Screen>
  );
}

function ProfileCard({ profile, canEdit }: { profile: ElderlyProfile; canEdit: boolean }) {
  const { t } = useT('careElderly');
  const c = profile.contacts;
  const call = (phone: string) => void Linking.openURL(`tel:${phone.replace(/[^+\d]/g, '')}`);
  return (
    <Card testID="ce-profile">
      <SectionHeader
        title={t('profile.title')}
        right={canEdit ? (
          <Button compact kind="ghost" label={t('common:actions.edit')} onPress={() => router.push(`/care-elderly/${profile.id}/edit` as never)} testID="ce-edit-profile" />
        ) : undefined}
      />
      <Field label={t('profile.conditions')} values={profile.conditions} lang={profile.lang} />
      {profile.allergies.length > 0 ? (
        <View style={{ gap: spacing.xs }}>
          <AppText variant="caption" muted>{t('profile.allergies')}</AppText>
          <Row wrap>
            {profile.allergies.map((a) => <Pill key={a} tone="danger" label={`⚠️ ${a}`} />)}
          </Row>
        </View>
      ) : null}
      {profile.diets.length > 0 ? (
        <View style={{ gap: spacing.xs }}>
          <AppText variant="caption" muted>{t('profile.diet')}</AppText>
          <Row wrap>
            {profile.diets.map((d) => <Pill key={d} tone="info" label={t(`diets.${d}`)} />)}
          </Row>
          {profile.dietNote ? <TranslatedText variant="body" text={profile.dietNote} lang={profile.lang} /> : null}
        </View>
      ) : null}
      <Field label={t('profile.mobilityAids')} values={profile.mobilityAids} lang={profile.lang} />
      {c.doctorName || c.doctorPhone ? (
        <ListRow icon="👩‍⚕️" title={c.doctorName ?? t('profile.doctorName')} subtitle={c.doctorPhone}
          right={c.doctorPhone ? <Button compact kind="secondary" icon="📞" label={t('profile.call')} onPress={() => call(c.doctorPhone as string)} /> : undefined} />
      ) : null}
      {c.clinicName || c.clinicPhone ? (
        <ListRow icon="🏥" title={c.clinicName ?? t('profile.clinicName')} subtitle={c.clinicPhone}
          right={c.clinicPhone ? <Button compact kind="secondary" icon="📞" label={t('profile.call')} onPress={() => call(c.clinicPhone as string)} testID="ce-call-clinic" /> : undefined} />
      ) : null}
    </Card>
  );
}

function Field({ label, values, lang }: { label: string; values: readonly string[]; lang: string }) {
  if (values.length === 0) return null;
  return (
    <View style={{ gap: spacing.xs }}>
      <AppText variant="caption" muted>{label}</AppText>
      <TranslatedText variant="body" text={values.join(', ')} lang={lang} />
    </View>
  );
}

export function ElderlyDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ElderlyDetailScreen elderlyId={id} />;
}
