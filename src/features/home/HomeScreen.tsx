import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { now } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { useAllInboxItems } from '@/core/inbox/registry';
import { JourneyTarget } from '@/core/journey/JourneyTarget';
import { useCurrentMember, useSession } from '@/core/session/session-store';
import { careEnabled } from '@/core/session/types';
import { colors, ramp, semantic, spacing } from '@/core/theme/tokens';
import { useAllTodayItems } from '@/core/today/registry';
import {
  AppText, Avatar, Button, Card, EmptyState, Icon, IconTile, ListGroup, NeedsYouCard, ProgressRing, Screen, SectionHeader,
} from '@/core/ui';
import { useCareChild } from '@/features/care-child/store';
import { useCareElderly } from '@/features/care-elderly/store';
import { usePetStore } from '@/features/care-pet/store';
import { careCards, dayProgress, hhmm, type CareCard, type CareSubject } from './care-strip';
import { dayPart, longDate, shortName } from './greeting';

const MAX_NEEDS = 3;
const go = (href: string) => () => router.push(href as never);

/** Family Home: how the helper's day is going, what needs you, and care at a glance. */
export function HomeScreen() {
  const { t } = useT('household');
  const me = useCurrentMember();
  const helper = useSession((s) => s.members.find((m) => m.role === 'helper'));
  const items = useAllTodayItems();
  const needs = useAllInboxItems();
  const subjects = useCareSubjects();
  const today = now();
  const at = hhmm(today);
  const day = dayProgress(items, at);
  const cards = careCards(subjects, items, at);
  const helperName = shortName(helper?.displayName);
  const summary = [
    t('common:ui.progress', { done: day.done, total: day.total }),
    day.late ? t('common:ui.lateCount', { count: day.late }) : null,
    day.cant ? t('home.cantCount', { count: day.cant }) : null,
  ].filter(Boolean).join(' · ');

  return (
    <Screen
      testID="home-screen"
      leading={me ? <Avatar name={me.displayName} role={me.role} size={36} /> : undefined}
      headerRight={
        <Button kind="ghost" size="sm" iconOnly icon="bell" label={t('more.notifications')} onPress={go('/content/notifications')} testID="home-notifications" />
      }
      eyebrow={longDate(today, me?.language ?? 'en')}
      title={t(`common:ui.${dayPart(today)}`, { name: shortName(me?.displayName) })}
    >
      {helper ? (
        <JourneyTarget id="home-progress">
          <Card
            elevation={2}
            onPress={go('/plan')}
            accessibilityLabel={`${t('common:ui.helperDay', { name: helperName })}, ${summary}`}
            testID="home-progress"
            style={styles.progress}
          >
            <ProgressRing value={day.done} max={day.total} size={72} stroke={8}>
              <AppText variant="title" weight="bold" tabular>{day.done}</AppText>
              <AppText variant="caption" weight="semibold" muted tabular style={styles.of}>/{day.total}</AppText>
            </ProgressRing>
            <View style={styles.flex}>
              <AppText variant="headline">{t('common:ui.helperDay', { name: helperName })}</AppText>
              <AppText variant="subhead" muted testID="home-progress-summary">
                {t('common:ui.progress', { done: day.done, total: day.total })}
                {day.late ? <AppText variant="subhead" weight="semibold" color={semantic.danger.text}> · {t('common:ui.lateCount', { count: day.late })}</AppText> : null}
                {day.cant ? <AppText variant="subhead" weight="semibold" color={semantic.warning.text}> · {t('home.cantCount', { count: day.cant })}</AppText> : null}
              </AppText>
              {day.now ? (
                <View style={styles.now}>
                  <View style={[styles.dot, { backgroundColor: colors.success }]} />
                  <AppText variant="caption" muted numberOfLines={1} style={styles.shrink}>
                    {t('common:ui.now')}: {day.now.title}
                  </AppText>
                </View>
              ) : null}
            </View>
            <Icon name="chev-r" size={20} color={colors.textTertiary} />
          </Card>
        </JourneyTarget>
      ) : null}

      <View style={styles.section}>
        <SectionHeader
          title={t('common:ui.needsYou')}
          icon="bell"
          count={needs.length || undefined}
          badge
          actionLabel={needs.length > MAX_NEEDS ? t('home.seeAll') : undefined}
          onAction={go('/household/inbox')}
        />
        {needs.length ? (
          <ListGroup testID="home-needs">
            {needs.slice(0, MAX_NEEDS).map((item, i) =>
              i === 0 ? (
                <JourneyTarget key={item.id} id="home.needsYou.first" radius={0}>
                  <NeedsYouCard item={item} />
                </JourneyTarget>
              ) : (
                <NeedsYouCard key={item.id} item={item} />
              ),
            )}
            {needs.length > MAX_NEEDS ? (
              <Button
                key="more"
                kind="ghost"
                size="sm"
                label={t('home.more', { count: needs.length - MAX_NEEDS })}
                onPress={go('/household/inbox')}
                testID="home-needs-more"
                style={styles.moreBtn}
              />
            ) : null}
          </ListGroup>
        ) : (
          <Card padded={false}>
            <EmptyState icon="check-circle" title={t('home.caughtUp')} message={t('home.caughtUpBody')} testID="home-all-clear" />
          </Card>
        )}
      </View>

      {cards.length ? (
        <View style={styles.section}>
          <SectionHeader title={t('common:ui.careToday')} icon="heart" actionLabel={t('common:ui.open')} onAction={go('/care')} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip} style={styles.stripWrap}>
            {cards.map((c) => (
              <JourneyTarget key={`${c.kind}-${c.id}`} id={`home.care.${c.kind}`}>
                <CareStatusCard card={c} />
              </JourneyTarget>
            ))}
          </ScrollView>
        </View>
      ) : null}
    </Screen>
  );
}

const STATE_COLOR: Readonly<Record<CareCard['state'], string>> = {
  alert: semantic.danger.fill,
  done: colors.success,
  next: semantic.info.fill,
  idle: ramp.sand[400],
};

function CareStatusCard({ card }: { card: CareCard }) {
  const { t } = useT('household');
  const first =
    card.state === 'alert' ? t('home.careAlert', { count: card.alerts })
      : card.state === 'done' ? t('home.careDone')
        : card.state === 'idle' ? t('home.careIdle')
          : card.next?.time ? t('home.careNextAt', { time: card.next.time, title: card.next.title }) : (card.next?.title ?? '');
  const second = card.total ? t('common:ui.progress', { done: card.done, total: card.total }) : undefined;
  return (
    <Card onPress={go(card.href)} accessibilityLabel={[card.name, first, second].filter(Boolean).join(', ')} testID={`home-care-${card.id}`} style={styles.careCard}>
      {card.kind === 'pet' ? (
        <IconTile name="paw" tone="coral" />
      ) : (
        <Avatar name={card.name} role={card.kind === 'elderly' ? 'viewer' : 'family'} size={40} />
      )}
      <View>
        <AppText variant="headline" numberOfLines={1}>{card.name}</AppText>
        <View style={styles.now}>
          <View style={[styles.dot, { backgroundColor: STATE_COLOR[card.state] }]} />
          <AppText variant="caption" color={card.state === 'alert' ? semantic.danger.text : ramp.sand[800]} numberOfLines={2} style={styles.shrink}>
            {first}
          </AppText>
        </View>
        {second ? <AppText variant="caption" muted tabular>{second}</AppText> : null}
      </View>
    </Card>
  );
}

function useCareSubjects(): CareSubject[] {
  const household = useSession((s) => s.household);
  const elders = useCareElderly((s) => s.profiles);
  const kids = useCareChild((s) => s.children);
  const pets = usePetStore((s) => s.pets);
  return useMemo(
    () => [
      ...(careEnabled(household, 'elderly') ? elders.map((p) => ({ kind: 'elderly' as const, id: p.id, name: p.name })) : []),
      ...(careEnabled(household, 'children') ? kids.map((c) => ({ kind: 'child' as const, id: c.id, name: c.name })) : []),
      ...(careEnabled(household, 'pets') ? pets.map((p) => ({ kind: 'pet' as const, id: p.id, name: p.name })) : []),
    ],
    [household, elders, kids, pets],
  );
}

const styles = StyleSheet.create({
  progress: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  of: { marginTop: -4 },
  now: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  section: { gap: spacing.sm },
  moreBtn: { borderWidth: 0, borderRadius: 0, minHeight: 52 },
  stripWrap: { marginHorizontal: -spacing.lg },
  strip: { gap: 10, paddingHorizontal: spacing.lg, paddingBottom: spacing.xs },
  careCard: { width: 168, gap: 10, padding: 14 },
});
