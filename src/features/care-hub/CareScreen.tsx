import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CareSection as ChildSection } from '@/features/care-child/section';
import { CareSection as ElderlySection } from '@/features/care-elderly/section';
import { CareSection as PetSection } from '@/features/care-pet/section';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole, useSession } from '@/core/session/session-store';
import { careEnabled } from '@/core/session/types';
import { spacing } from '@/core/theme/tokens';
import { Button, Card, EmptyState, ListGroup, ListRow, Screen, Sheet } from '@/core/ui';

type AddTarget = { readonly key: 'elderly' | 'children' | 'pets'; readonly icon: 'user' | 'school' | 'paw'; readonly tone: 'plum' | 'amber' | 'coral'; readonly href: string };
const ADD: readonly AddTarget[] = [
  { key: 'elderly', icon: 'user', tone: 'plum', href: '/care-elderly/new' },
  { key: 'children', icon: 'school', tone: 'amber', href: '/care-child/edit' },
  { key: 'pets', icon: 'paw', tone: 'coral', href: '/care-pet' },
];

/** Care tab: one card per person or pet. Each care feature renders its own cards. */
export function CareScreen() {
  const { t } = useT('careElderly');
  const role = useCurrentRole();
  const household = useSession((s) => s.household);
  const [adding, setAdding] = useState(false);
  const enabled = ADD.filter((a) => careEnabled(household, a.key));
  const canAdd = can(role, 'care.configure') && enabled.length > 0;
  const go = (href: string) => {
    setAdding(false);
    router.push(href as never);
  };

  return (
    <Screen
      title={t('common:tabs.care')}
      testID="care-screen"
      headerRight={canAdd ? (
        <Button kind="secondary" size="sm" icon="plus" iconOnly label={t('hub.add')} onPress={() => setAdding(true)} testID="care-add" />
      ) : undefined}
    >
      {enabled.length === 0 ? (
        <Card padded={false} testID="care-empty">
          <EmptyState
            icon="heart"
            tone="plum"
            title={t('hub.emptyTitle')}
            message={t('hub.empty')}
            actionLabel={can(role, 'household.manage') ? t('hub.turnOn') : undefined}
            onAction={() => router.push('/household/edit' as never)}
          />
        </Card>
      ) : (
        <View style={styles.cards}>
          <ElderlySection />
          <ChildSection />
          <PetSection />
        </View>
      )}
      <Sheet visible={adding} onClose={() => setAdding(false)} title={t('hub.add')} icon="plus" testID="care-add-sheet">
        <ListGroup>
          {enabled.map((a) => (
            <ListRow key={a.key} icon={a.icon} tone={a.tone} title={t(`hub.kinds.${a.key}`)} onPress={() => go(a.href)} testID={`care-add-${a.key}`} />
          ))}
        </ListGroup>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  cards: { gap: spacing.md },
});
