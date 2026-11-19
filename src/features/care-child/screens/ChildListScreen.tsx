import { router, Stack } from 'expo-router';
import { useShallow } from 'zustand/react/shallow';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { Button, EmptyState, Screen } from '@/core/ui';
import { ChildCard } from '../components/ChildCard';
import { useActor } from '../components/use-actor';
import { useCareChild } from '../store';

export function ChildListScreen() {
  const { t } = useT('careChild');
  const actor = useActor();
  const children = useCareChild(useShallow((s) => s.children));
  return (
    <Screen title={t('title')} testID="cc-list">
      <Stack.Screen options={{ title: t('title') }} />
      {children.length === 0 ? <EmptyState icon="🧒" message={t('list.empty')} /> : null}
      {children.map((c) => <ChildCard key={c.id} child={c} />)}
      <Button kind="secondary" icon="🗓️" label={t('timetable.open')} onPress={() => router.push('/care-child/timetable')} />
      <Button kind="secondary" icon="👶" label={t('baby.open')} onPress={() => router.push('/care-child/baby-log')} />
      {can(actor.role, 'care.configure')
        ? <Button icon="➕" label={t('list.add')} onPress={() => router.push('/care-child/edit')} testID="cc-add-child" />
        : null}
    </Screen>
  );
}
