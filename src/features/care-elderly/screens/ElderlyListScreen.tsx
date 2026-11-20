import { router, Stack } from 'expo-router';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { Avatar, Button, EmptyState, ListGroup, ListRow, Screen } from '@/core/ui';
import { Disclaimer } from '../components/Disclaimer';
import { useCareElderly } from '../store';

export function ElderlyListScreen() {
  const { t } = useT('careElderly');
  const role = useCurrentRole();
  const profiles = useCareElderly((s) => s.profiles);
  const canAdd = can(role, 'care.configure');
  const add = () => router.push('/care-elderly/new' as never);
  return (
    <Screen
      title={t('title')}
      back
      testID="ce-list"
      footer={canAdd && profiles.length > 0 ? (
        <Button block size="lg" icon="plus" label={t('list.add')} onPress={add} testID="ce-add-person" />
      ) : undefined}
    >
      <Stack.Screen options={{ title: t('title') }} />
      {profiles.length === 0 ? (
        <EmptyState
          icon="user"
          tone="plum"
          message={t('list.empty')}
          actionLabel={canAdd ? t('list.add') : undefined}
          onAction={canAdd ? add : undefined}
          testID="ce-list-empty"
        />
      ) : (
        <ListGroup>
          {profiles.map((p) => (
            <ListRow
              key={p.id}
              testID={`ce-person-${p.id}`}
              leading={<Avatar name={p.name} role="viewer" size={44} />}
              title={p.name}
              subtitle={p.conditions.join(', ')}
              chevron
              large
              onPress={() => router.push(`/care-elderly/${p.id}` as never)}
            />
          ))}
        </ListGroup>
      )}
      <Disclaimer />
    </Screen>
  );
}
