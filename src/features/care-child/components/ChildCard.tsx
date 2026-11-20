import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { now, todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { ramp, spacing } from '@/core/theme/tokens';
import { AppText, Avatar, Card, Chip, Icon } from '@/core/ui';
import { checkinSlots, checkinsForDay, lastCheckin, nextSlot } from '../domain/checkins';
import type { Child } from '../domain/profile';
import { checklistFor } from '../domain/school-items';
import { dayOfWeek, hhmm } from '../domain/time';
import { entriesForDay } from '../domain/timetable';
import { useCareChild } from '../store';
import { childSubtitle } from './ChildHeader';

/** One child on the Care hub: who, the next check-in or the last one, and anything waiting on a parent. */
export function ChildCareCard({ child }: { child: Child }) {
  const { t } = useT('careChild');
  const { checkins, timetable, items } = useCareChild(useShallow((s) => ({ checkins: s.checkins, timetable: s.timetable, items: s.schoolItems })));
  const today = todayKey();
  const entries = entriesForDay(timetable, child.id, dayOfWeek(today));
  const next = nextSlot(checkinSlots(entries, checkinsForDay(checkins, child.id, today)), hhmm(now()));
  const last = lastCheckin(checkins, child.id, today);
  const forParent = checklistFor(child.id, today, timetable, items).items.filter((i) => i.needsParent && i.status !== 'done').length;
  const subtitle = childSubtitle(child);
  return (
    <Card onPress={() => router.push(`/care-child/${child.id}`)} accessibilityLabel={t('list.open', { name: child.name })} testID={`cc-card-${child.id}`}>
      <View style={styles.head}>
        <Avatar name={child.name} role="family" size={52} />
        <View style={styles.text}>
          <AppText variant="headline">{child.name}</AppText>
          {subtitle ? <AppText variant="subhead" muted numberOfLines={1}>{subtitle}</AppText> : null}
        </View>
        <Icon name="chev-r" size={20} color={ramp.sand[400]} />
      </View>
      <View style={styles.chips}>
        {last ? (
          <Chip icon="check" tone="success" label={t('checkin.last', { kind: t(`checkin.${last.kind}`), time: hhmm(new Date(last.at)) })} />
        ) : null}
        {next ? <Chip icon="school" tone="amber" label={t(`checkin.next.${next.kind}`, { time: next.time })} /> : null}
        {forParent ? <Chip icon="note" tone="warning" label={t('schoolItems.forParent', { count: forParent })} /> : null}
        {child.allergies.length ? <Chip icon="alert" tone="danger" label={t('profile.allergyBadge', { allergens: child.allergies.join(', ') })} /> : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  text: { flex: 1, gap: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
});
