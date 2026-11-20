import { Stack } from 'expo-router';

import { useT } from '@/core/i18n';
import { useAllInboxItems } from '@/core/inbox/registry';
import { Card, EmptyState, ListGroup, NeedsYouCard, Screen } from '@/core/ui';

/** Every "Needs you" item, most urgent first (Home shows the top three). */
export function InboxScreen() {
  const { t } = useT('household');
  const needs = useAllInboxItems();
  return (
    <Screen back title={t('common:ui.needsYou')} testID="inbox-screen">
      <Stack.Screen options={{ headerShown: false }} />
      {needs.length ? (
        <ListGroup>
          {needs.map((item) => <NeedsYouCard key={item.id} item={item} />)}
        </ListGroup>
      ) : (
        <Card padded={false}>
          <EmptyState icon="check-circle" title={t('home.caughtUp')} message={t('home.caughtUpBody')} testID="inbox-empty" />
        </Card>
      )}
    </Screen>
  );
}
