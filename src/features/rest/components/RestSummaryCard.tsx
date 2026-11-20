import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { todayKey } from '@/core/data/clock';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { ramp, semantic, spacing } from '@/core/theme/tokens';
import { AppText, Card, Icon, IconTile, ListRow, StatusPill } from '@/core/ui';
import { daysInclusive } from '../domain/dates';
import { upcomingLeave } from '../domain/leave';
import { resolveRestStatus, upcomingRestDates } from '../domain/schedule';
import { useRestState } from '../hooks';
import { DecisionPill } from './DecisionPill';
import { LEAVE_LOOK, useRestFormat } from './use-rest-format';

export interface RestSummaryCardProps {
  /** Also list pending proposals and the next leave under the hero (Me tab). */
  withRows?: boolean;
  /** Tapping the card; defaults to opening /rest. Pass null to make it static. */
  onPress?: (() => void) | null;
}

/** "Next rest day" hero for the helper's Me tab and the top of the rest screen. */
export function RestSummaryCard({ withRows = true, onPress }: RestSummaryCardProps) {
  const f = useRestFormat();
  const state = useRestState();
  const today = todayKey();
  const next = upcomingRestDates(today, state, 1)[0];
  const swap = next ? state.proposals.find((p) => p.status === 'approved' && p.swapTo === next) : undefined;
  const pending = state.proposals.filter((p) => p.status === 'pending');
  const leave = upcomingLeave(state.leave, today)[0];
  const open = onPress === null ? undefined : onPress ?? (() => router.push('/rest' as never));

  const hero = (
    <View style={styles.hero}>
      <AppText eyebrow color={semantic.success.text}>{f.t('home.nextRest')}</AppText>
      <View style={styles.titleRow}>
        <AppText variant="title" testID="rest-next" style={styles.flex}>{next ? f.date(next) : f.t('settings.none')}</AppText>
        {next === today ? <StatusPill label={f.t('home.today')} tone="success" icon="check" /> : null}
        {open ? <Icon name="chev-r" size={20} color={ramp.sand[400]} /> : null}
      </View>
      <AppText variant="subhead" muted>
        {swap ? f.t('home.swappedFrom', { date: f.date(swap.date) }) : f.pattern(state.pattern)}
      </AppText>
      <AppText variant="caption" muted testID="rest-today">
        {f.t('todayStatus', { status: f.status(resolveRestStatus(today, state)) })}
      </AppText>
    </View>
  );

  return (
    <Card padded={false} elevation={2} style={styles.card} testID="rest-summary">
      {open ? (
        <Pressable accessibilityRole="button" accessibilityLabel={f.t('title')} onPress={open} testID="rest-summary-open"
          style={({ pressed }) => pressed && styles.pressed}>
          {hero}
        </Pressable>
      ) : hero}
      {withRows ? (
        <>
          {pending.map((p) => (
            <ListRow
              key={p.id}
              testID={`rest-summary-${p.id}`}
              leading={<IconTile name={p.swapTo ? 'swap' : 'rest'} tone="plum" size="sm" />}
              title={p.swapTo ? f.t('propose.swapSummary', { from: f.date(p.date), to: f.date(p.swapTo) }) : f.t('propose.planSummary', { date: f.date(p.date) })}
              right={<DecisionPill status={p.status} />}
            />
          ))}
          {leave ? (
            <ListRow
              testID={`rest-summary-${leave.id}`}
              leading={<IconTile name={LEAVE_LOOK[leave.type].icon} tone={LEAVE_LOOK[leave.type].tone} size="sm" />}
              title={f.t(`leave.typeLabels.${leave.type}`)}
              subtitle={`${f.range(leave.from, leave.to)} · ${f.t('days', { count: daysInclusive(leave.from, leave.to) })}`}
            />
          ) : null}
        </>
      ) : null}
    </Card>
  );
}

/** Household hub row: "Rest days & leave · Full day every Sunday · To review: 1". */
export function RestHouseholdRow() {
  const f = useRestFormat();
  const role = useCurrentRole();
  const state = useRestState();
  const review = can(role, 'rest.approve')
    ? state.proposals.filter((p) => p.status === 'pending').length + state.leave.filter((l) => l.status === 'pending').length
    : 0;
  const subtitle = [f.pattern(state.pattern), review > 0 ? f.t('home.toReview', { count: review }) : ''].filter(Boolean).join(' · ');
  return (
    <ListRow testID="rest-household-row" icon="rest" tone="success" title={f.t('title')} subtitle={subtitle}
      onPress={() => router.push('/rest' as never)} />
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden' },
  hero: { padding: spacing.lg, gap: 2, backgroundColor: semantic.success.tint },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },
});
