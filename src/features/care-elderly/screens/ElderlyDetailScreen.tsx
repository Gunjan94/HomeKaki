import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { spacing } from '@/core/theme/tokens';
import { Button, EmptyState, ListGroup, ListRow, Screen, SegmentedControl, Sheet } from '@/core/ui';
import type { IconName } from '@/core/ui/icons/paths';
import { Disclaimer } from '../components/Disclaimer';
import { ElderlyHeader } from '../components/ElderlyHeader';
import { useProfile } from '../hooks';
import { LogSegment } from './detail/LogSegment';
import { OverviewSegment } from './detail/OverviewSegment';
import { ProfileSegment } from './detail/ProfileSegment';
import { ScheduleSegment } from './detail/ScheduleSegment';
import { isSegment, SEGMENTS, type Segment } from './detail/types';

type MenuItem = { readonly sub: string; readonly icon: IconName; readonly label: string; readonly testID: string };

export function ElderlyDetailScreen({ elderlyId, initialSegment }: { elderlyId: string; initialSegment?: Segment }) {
  const { t } = useT('careElderly');
  const role = useCurrentRole();
  const profile = useProfile(elderlyId);
  const [segment, setSegment] = useState<Segment>(initialSegment ?? 'overview');
  const [menu, setMenu] = useState(false);

  if (!profile) {
    return (
      <Screen back={t('common:tabs.care')}>
        <EmptyState icon="search" message={t('errors.notFound')} testID="ce-not-found" />
      </Screen>
    );
  }

  const items: MenuItem[] = [
    ...(can(role, 'care.configure') ? [{ sub: 'edit', icon: 'pencil' as const, label: t('profile.edit'), testID: 'ce-menu-edit' }] : []),
    { sub: 'medicines', icon: 'pill', label: t('medicines.title'), testID: 'ce-go-medicines' },
    { sub: 'readings', icon: 'pulse', label: t('readings.title'), testID: 'ce-menu-readings' },
    { sub: 'meals', icon: 'utensils', label: t('meals.title'), testID: 'ce-menu-meals' },
    { sub: 'appointments', icon: 'medical', label: t('appointments.title'), testID: 'ce-menu-appointments' },
    { sub: 'routines', icon: 'bath', label: t('routines.title'), testID: 'ce-menu-routines' },
  ];
  const open = (sub: string) => {
    setMenu(false);
    router.push(`/care-elderly/${elderlyId}/${sub}` as never);
  };

  return (
    <Screen
      back={t('common:tabs.care')}
      testID="ce-detail"
      headerRight={
        <Button kind="secondary" size="sm" icon="more" iconOnly label={t('ui.more')} onPress={() => setMenu(true)} testID="ce-more" />
      }
    >
      <Stack.Screen options={{ title: profile.name }} />
      <ElderlyHeader profile={profile} />
      <SegmentedControl
        options={SEGMENTS.map((value) => ({ value, label: t(`ui.segments.${value}`), testID: `ce-seg-${value}` }))}
        value={segment}
        onChange={(v) => setSegment(v as Segment)}
      />
      <View style={styles.body}>
        {segment === 'overview' ? <OverviewSegment profile={profile} onSegment={setSegment} /> : null}
        {segment === 'schedule' ? <ScheduleSegment profile={profile} /> : null}
        {segment === 'log' ? <LogSegment profile={profile} /> : null}
        {segment === 'profile' ? <ProfileSegment profile={profile} /> : null}
      </View>
      <Disclaimer />

      <Sheet visible={menu} onClose={() => setMenu(false)} title={profile.name} testID="ce-more-sheet">
        <ListGroup>
          {items.map((i) => (
            <ListRow key={i.sub} icon={i.icon} tone="plum" title={i.label} chevron onPress={() => open(i.sub)} testID={i.testID} />
          ))}
        </ListGroup>
      </Sheet>
    </Screen>
  );
}

export function ElderlyDetailRoute() {
  const { id, segment } = useLocalSearchParams<{ id: string; segment?: string }>();
  return <ElderlyDetailScreen elderlyId={id} initialSegment={isSegment(segment) ? segment : undefined} />;
}

const styles = StyleSheet.create({
  body: { marginTop: spacing.xs },
});
