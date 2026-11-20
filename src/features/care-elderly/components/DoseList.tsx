import { StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { JourneyTarget } from '@/core/journey/JourneyTarget';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { radius, spacing } from '@/core/theme/tokens';
import { AppText, Button, ListGroup, ListRow, StatusPill, useToast, type PillTone } from '@/core/ui';
import type { IconName } from '@/core/ui/icons/paths';
import type { DoseStatus } from '../domain/doses';
import type { DoseRow } from '../domain/summary';
import { toTime } from '../format';
import { useCareElderly } from '../store';

const LOOK: Record<DoseStatus, { tone: PillTone; icon: IconName }> = {
  given: { tone: 'success', icon: 'check-circle' },
  upcoming: { tone: 'neutral', icon: 'clock' },
  due: { tone: 'warning', icon: 'clock' },
  missed: { tone: 'danger', icon: 'x-circle' },
};

/** Today's doses in time order. Carers get one "Give" button per dose; everyone else sees its status. */
export function DoseList({ rows, testID }: { rows: readonly DoseRow[]; testID?: string }) {
  const { t } = useT('careElderly');
  const role = useCurrentRole();
  const markGiven = useCareElderly((s) => s.markGiven);
  const undoGiven = useCareElderly((s) => s.undoGiven);
  const toast = useToast();
  const canLog = can(role, 'care.log');
  const firstOpen = rows.find((r) => r.status !== 'given')?.dose.key;

  const give = (row: DoseRow) => {
    const res = markGiven(row.med.id, row.dose.dateKey, row.dose.time);
    if (!res.ok) return;
    toast.show({
      message: t('ui.givenToast', { medicine: row.med.name }),
      actionLabel: t('common:ui.undo'),
      onAction: () => void undoGiven(res.value),
    });
  };

  return (
    <ListGroup testID={testID}>
      {rows.map((row) => {
        const { dose, med, status, given } = row;
        const look = LOOK[status];
        const label = status === 'given' && given ? t('ui.givenAt', { time: toTime(given.givenAt) }) : t(`medicines.status.${status}`);
        const button = (
          <Button
            size="sm"
            kind={status === 'missed' ? 'danger' : 'primary'}
            label={t('ui.give')}
            accessibilityHint={t('medicines.give', { time: dose.time })}
            onPress={() => give(row)}
            testID={`ce-give-${med.id}-${dose.time}`}
            style={styles.give}
          />
        );
        return (
          <ListRow
            key={dose.key}
            testID={`ce-dose-${med.id}-${dose.time}`}
            leading={
              <View style={styles.time}>
                <AppText variant="headline" tabular>{dose.time}</AppText>
              </View>
            }
            title={med.name}
            subtitle={`${med.dose} · ${t(`food.${med.food}`)}`}
            right={
              status !== 'given' && canLog ? (
                dose.key === firstOpen ? <JourneyTarget id="elderly.med.given" radius={radius.sm}>{button}</JourneyTarget> : button
              ) : (
                <StatusPill tone={look.tone} icon={look.icon} label={label} />
              )
            }
          />
        );
      })}
    </ListGroup>
  );
}

const styles = StyleSheet.create({
  time: { width: 52, alignItems: 'center' },
  give: { minWidth: 84, minHeight: 48, paddingHorizontal: spacing.md },
});
