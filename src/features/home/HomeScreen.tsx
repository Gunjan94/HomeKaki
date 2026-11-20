import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { now } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { useAllInboxItems } from '@/core/inbox/registry';
import { JourneyTarget } from '@/core/journey/JourneyTarget';
import { useCurrentMember, useSession } from '@/core/session/session-store';
import { colors, spacing } from '@/core/theme/tokens';
import { useAllTodayItems } from '@/core/today/registry';
import { AppText, Avatar, Card, EmptyState, Icon, ListGroup, ListRow, NeedsYouCard, ProgressRing, Screen, SectionHeader } from '@/core/ui';
import { dayPart, longDate, shortName } from './greeting';

const MAX_NEEDS = 3;

/** Family Home: how the helper's day is going, what needs you, and care at a glance. */
export function HomeScreen() {
  const { t } = useT();
  const me = useCurrentMember();
  const helper = useSession((s) => s.members.find((m) => m.role === 'helper'));
  const items = useAllTodayItems();
  const needs = useAllInboxItems();
  const today = now();
  const done = items.filter((i) => i.status === 'done').length;
  const total = items.length;
  const nowItem = items.find((i) => i.status === 'todo');

  return (
    <Screen
      testID="home-screen"
      leading={me ? <Avatar name={me.displayName} role={me.role} size={36} /> : undefined}
      eyebrow={longDate(today, me?.language ?? 'en')}
      title={t(`ui.${dayPart(today)}`, { name: shortName(me?.displayName) })}
    >
      {helper ? (
        <JourneyTarget id="home-progress">
          <Card
            onPress={() => router.push('/plan' as never)}
            accessibilityLabel={`${t('ui.helperDay', { name: shortName(helper.displayName) })}, ${t('ui.progress', { done, total })}`}
            testID="home-progress"
            style={styles.progress}
          >
            <ProgressRing value={done} max={total} size={72} stroke={8}>
              <AppText variant="title" weight="bold" tabular>{done}</AppText>
              <AppText variant="caption" weight="semibold" muted tabular style={styles.of}>/{total}</AppText>
            </ProgressRing>
            <View style={{ flex: 1 }}>
              <AppText variant="headline">{t('ui.helperDay', { name: shortName(helper.displayName) })}</AppText>
              <AppText variant="subhead" muted>{t('ui.progress', { done, total })}</AppText>
              {nowItem ? (
                <View style={styles.now}>
                  <View style={styles.dot} />
                  <AppText variant="caption" muted numberOfLines={1} style={{ flexShrink: 1 }}>
                    {t('ui.now')}: {nowItem.title}
                  </AppText>
                </View>
              ) : null}
            </View>
            <Icon name="chev-r" size={20} color={colors.textTertiary} />
          </Card>
        </JourneyTarget>
      ) : null}

      <View style={styles.section}>
        <SectionHeader title={t('ui.needsYou')} icon="bell" count={needs.length || undefined} badge />
        {needs.length ? (
          needs.slice(0, MAX_NEEDS).map((item) => <NeedsYouCard key={item.id} item={item} />)
        ) : (
          <Card padded={false}>
            <EmptyState icon="check-circle" title={t('ui.allClear')} message={t('ui.allClearBody')} testID="home-all-clear" />
          </Card>
        )}
      </View>

      <View style={styles.section}>
        <SectionHeader title={t('ui.careToday')} icon="heart" actionLabel={t('ui.open')} onAction={() => router.push('/care' as never)} />
        <ListGroup>
          <ListRow icon="heart" tone="plum" title={t('tabs.care')} onPress={() => router.push('/care' as never)} testID="home-care" />
        </ListGroup>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  progress: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  of: { marginTop: -4 },
  now: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.success },
  section: { gap: spacing.sm },
});
