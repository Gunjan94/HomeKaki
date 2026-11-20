import { router, Stack } from 'expo-router';
import { useShallow } from 'zustand/react/shallow';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { Button, Card, EmptyState, ListGroup, ListRow, Screen } from '@/core/ui';
import { ChildCareCard } from '../components/ChildCard';
import { useCareBack } from '../components/nav';
import { useActor } from '../components/use-actor';
import { useCareChild } from '../store';

export function ChildListScreen() {
  const { t } = useT('careChild');
  const actor = useActor();
  const back = useCareBack();
  const children = useCareChild(useShallow((s) => s.children));
  const canConfigure = can(actor.role, 'care.configure');
  return (
    <Screen
      back={back.label}
      onBack={back.onBack}
      title={t('title')}
      testID="cc-list"
      footer={canConfigure ? (
        <Button size="lg" block icon="plus" label={t('list.add')} onPress={() => router.push('/care-child/edit')} testID="cc-add-child" />
      ) : undefined}
    >
      <Stack.Screen options={{ title: t('title') }} />
      {children.length === 0 ? <Card padded={false}><EmptyState icon="school" tone="amber" message={t('list.empty')} /></Card> : null}
      {children.map((c) => <ChildCareCard key={c.id} child={c} />)}
      <ListGroup>
        <ListRow icon="calendar" tone="amber" title={t('timetable.week')} subtitle={t('timetable.weekHint')} onPress={() => router.push('/care-child/timetable')} testID="cc-list-timetable" />
        <ListRow icon="drop" tone="sky" title={t('baby.open')} subtitle={t('baby.hint')} onPress={() => router.push('/care-child/baby-log')} testID="cc-list-baby" />
      </ListGroup>
    </Screen>
  );
}
