import { router } from 'expo-router';

import { useT } from '@/core/i18n';
import { JourneyTarget } from '@/core/journey/JourneyTarget';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { Card, EmptyState } from '@/core/ui';
import { PersonCard } from './components/PersonCard';
import { useElderlyEnabled, useMissedDoseWatcher } from './hooks';
import { useCareElderly } from './store';

/** Elderly care on the Care tab: one card per person, only when the household has elderly care switched on. */
export function CareSection() {
  const enabled = useElderlyEnabled();
  useMissedDoseWatcher(enabled);
  return enabled ? <ElderlyCards /> : null;
}

function ElderlyCards() {
  const { t } = useT('careElderly');
  const role = useCurrentRole();
  const profiles = useCareElderly((s) => s.profiles);
  if (profiles.length === 0) {
    const canAdd = can(role, 'care.configure');
    return (
      <Card padded={false} testID="ce-section-empty">
        <EmptyState
          icon="user"
          tone="plum"
          title={t('title')}
          message={t('list.empty')}
          actionLabel={canAdd ? t('list.add') : undefined}
          onAction={canAdd ? () => router.push('/care-elderly/new' as never) : undefined}
        />
      </Card>
    );
  }
  return (
    <>
      {profiles.map((p, i) =>
        i === 0 ? (
          <JourneyTarget key={p.id} id="elderly.card">
            <PersonCard profile={p} />
          </JourneyTarget>
        ) : (
          <PersonCard key={p.id} profile={p} />
        ),
      )}
    </>
  );
}
