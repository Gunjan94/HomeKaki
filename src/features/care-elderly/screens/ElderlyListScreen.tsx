import { router, Stack } from 'expo-router';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { Button, Card, EmptyState, ListRow, Screen } from '@/core/ui';
import { Disclaimer } from '../components/Disclaimer';
import { useCareElderly } from '../store';

export function ElderlyListScreen() {
  const { t } = useT('careElderly');
  const role = useCurrentRole();
  const profiles = useCareElderly((s) => s.profiles);
  return (
    <Screen title={t('title')} testID="ce-list">
      <Stack.Screen options={{ title: t('title') }} />
      {profiles.length === 0 ? <EmptyState icon="👵" message={t('list.empty')} /> : null}
      {profiles.length > 0 ? (
        <Card>
          {profiles.map((p) => (
            <ListRow
              key={p.id}
              testID={`ce-person-${p.id}`}
              icon={p.avatarEmoji}
              title={p.name}
              subtitle={p.conditions.join(', ')}
              onPress={() => router.push(`/care-elderly/${p.id}` as never)}
            />
          ))}
        </Card>
      ) : null}
      {can(role, 'care.configure') ? (
        <Button icon="➕" label={t('list.add')} onPress={() => router.push('/care-elderly/new' as never)} testID="ce-add-person" />
      ) : null}
      <Disclaimer />
    </Screen>
  );
}
