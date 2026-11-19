import { router } from 'expo-router';

import { now, todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { Button, Card, ListRow, Pill, SectionHeader } from '@/core/ui';
import { NeedsHelpButton } from './components/NeedsHelpButton';
import { doseStatus, scheduledDoses } from './domain/doses';
import { useElderlyEnabled, useMissedDoseWatcher } from './hooks';
import { useCareElderly } from './store';

/** Elderly care on the Care tab — only when the household has elderly care switched on. */
export function CareSection() {
  const enabled = useElderlyEnabled();
  useMissedDoseWatcher(enabled);
  return enabled ? <ElderlySection /> : null;
}

function ElderlySection() {
  const { t } = useT('careElderly');
  const role = useCurrentRole();
  const profiles = useCareElderly((s) => s.profiles);
  const medications = useCareElderly((s) => s.medications);
  const doses = useCareElderly((s) => s.doses);
  const at = now();
  const dateKey = todayKey();
  return (
    <>
      <SectionHeader
        title={`👵 ${t('title')}`}
        right={<Button compact kind="ghost" label={t('section.all')} onPress={() => router.push('/care-elderly' as never)} testID="ce-section-all" />}
      />
      {profiles.length === 1 && can(role, 'care.emergency') ? <NeedsHelpButton elderlyId={profiles[0].id} /> : null}
      <Card testID="ce-section">
        {profiles.length === 0 ? (
          <ListRow icon="➕" title={t('list.empty')} onPress={() => router.push('/care-elderly' as never)} />
        ) : null}
        {profiles.map((p) => {
          const today = scheduledDoses(medications.filter((m) => m.elderlyId === p.id), dateKey);
          const statuses = today.map((d) => doseStatus(d, doses, at));
          const missed = statuses.filter((x) => x === 'missed').length;
          return (
            <ListRow
              key={p.id}
              testID={`ce-section-${p.id}`}
              icon={p.avatarEmoji}
              title={p.name}
              subtitle={t('detail.dosesGiven', { given: statuses.filter((x) => x === 'given').length, total: today.length })}
              right={missed > 0 ? <Pill tone="danger" label={t('medicines.missedCount', { count: missed })} /> : undefined}
              onPress={() => router.push(`/care-elderly/${p.id}` as never)}
            />
          );
        })}
      </Card>
    </>
  );
}
