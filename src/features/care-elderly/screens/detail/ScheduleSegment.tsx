import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { now, todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole, useSession } from '@/core/session/session-store';
import { colors, semantic, spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, EmptyState, Icon, ListGroup, ListRow, SectionHeader, useToast } from '@/core/ui';
import { DoseList } from '../../components/DoseList';
import { MedicineStockCard } from '../../components/MedicineStockCard';
import { upcomingAppointments } from '../../domain/appointments';
import { todaysDoses } from '../../domain/summary';
import type { ElderlyProfile } from '../../domain/types';
import { formatDateTime } from '../../format';
import { useCareElderly } from '../../store';

export function ScheduleSegment({ profile }: { profile: ElderlyProfile }) {
  const { t, i18n } = useT('careElderly');
  const role = useCurrentRole();
  const helper = useSession((s) => s.members.find((m) => m.role === 'helper'));
  const medications = useCareElderly((s) => s.medications);
  const doseRecords = useCareElderly((s) => s.doses);
  const appointments = useCareElderly((s) => s.appointments);
  const routines = useCareElderly((s) => s.routines);
  const remindDose = useCareElderly((s) => s.remindDose);
  const toast = useToast();
  const at = now();
  const id = profile.id;
  const doses = todaysDoses(medications, doseRecords, id, todayKey(), at);
  const missed = doses.rows.find((r) => r.status === 'missed');
  const active = medications.filter((m) => m.elderlyId === id && m.active);
  const next = upcomingAppointments(appointments, id, at)[0];
  const routineCount = routines.filter((r) => r.elderlyId === id).length;
  const helperName = helper?.displayName.split(' ')[0];
  const go = (sub: string) => router.push(`/care-elderly/${id}/${sub}` as never);

  return (
    <View style={styles.wrap} testID="ce-schedule">
      {missed ? (
        <Card tone="danger" testID="ce-missed-notice" style={styles.notice}>
          <Icon name="alert" size={22} color={semantic.danger.text} />
          <View style={{ flex: 1, gap: 2 }}>
            <AppText variant="headline" color={semantic.danger.text}>
              {t('ui.missedTitle', { medicine: missed.med.name, time: missed.dose.time })}
            </AppText>
            <AppText variant="subhead" color={colors.text}>{t('ui.missedBody')}</AppText>
          </View>
          {helperName && can(role, 'care.configure') ? (
            <Button
              kind="danger"
              size="sm"
              icon="bell"
              label={t('ui.remind', { name: helperName })}
              onPress={() => {
                if (remindDose(missed.med.id, missed.dose.time).ok) toast.show({ icon: 'bell', message: t('ui.reminded', { name: helperName }) });
              }}
              testID="ce-remind"
            />
          ) : null}
        </Card>
      ) : null}

      <View style={styles.section}>
        <SectionHeader title={t('ui.todaysMedicines')} icon="pill" count={doses.total ? t('ui.givenOf', { given: doses.given, total: doses.total }) : undefined} />
        {doses.total ? (
          <DoseList rows={doses.rows} testID="ce-dose-list" />
        ) : (
          <Card padded={false}><EmptyState icon="pill" tone="plum" message={t('medicines.empty')} /></Card>
        )}
      </View>

      {active.length ? (
        <View style={styles.section}>
          <SectionHeader
            title={t('medicines.title')}
            count={t('ui.activeCount', { count: active.length })}
            actionLabel={t('ui.manage')}
            onAction={() => go('medicines')}
          />
          {active.map((m) => <MedicineStockCard key={m.id} med={m} onPress={() => go('medicines')} />)}
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionHeader title={t('ui.visitsRoutines')} />
        <ListGroup>
          <ListRow
            icon="calendar"
            tone="sky"
            title={t('appointments.title')}
            subtitle={next ? `${next.clinicName} · ${formatDateTime(next.at, i18n.language)}` : t('appointments.none')}
            onPress={() => go('appointments')}
            testID="ce-go-appointments"
          />
          <ListRow
            icon="bath"
            tone="plum"
            title={t('routines.title')}
            subtitle={routineCount ? t('ui.routineCount', { count: routineCount }) : t('routines.none')}
            onPress={() => go('routines')}
            testID="ce-go-routines"
          />
        </ListGroup>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xl },
  section: { gap: spacing.sm },
  notice: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' },
});
