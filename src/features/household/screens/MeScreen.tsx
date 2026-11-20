import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { JourneyTarget } from '@/core/journey/JourneyTarget';
import { can } from '@/core/session/permissions';
import { useCurrentMember, useSession } from '@/core/session/session-store';
import { semantic, spacing } from '@/core/theme/tokens';
import { AppText, Avatar, Card, Chip, Icon, ListGroup, ListRow, Screen, StatusPill } from '@/core/ui';
import { useRestFormat } from '@/features/rest/components/use-rest-format';
import { daysInclusive } from '@/features/rest/domain/dates';
import { upcomingLeave } from '@/features/rest/domain/leave';
import { resolveRestStatus, upcomingRestDates } from '@/features/rest/domain/schedule';
import { useRestState } from '@/features/rest/hooks';
import { languageName } from '../components/language';

const go = (href: string) => () => router.push(href as never);

/** Helper "Me" tab: her profile, next rest day, private notes, language, help numbers and privacy. */
export function MeScreen() {
  const { t } = useT('household');
  const f = useRestFormat();
  const me = useCurrentMember();
  const household = useSession((s) => s.household);
  const role = me?.role ?? 'viewer';
  const rest = useRestState();
  const today = todayKey();
  const next = upcomingRestDates(today, rest, 1)[0];
  const swaps = rest.proposals.filter((p) => p.status === 'pending');
  const leave = upcomingLeave(rest.leave, today)[0];
  const range = (from: string, to: string) => (from === to ? f.date(from) : f.t('range', { from: f.date(from), to: f.date(to) }));

  return (
    <Screen title={t('common:tabs.me')} testID="me-screen">
      {me ? (
        <Card style={styles.profile} testID="me-profile">
          <Avatar name={me.displayName} role={me.role} size={56} />
          <View style={styles.flex}>
            <AppText variant="title">{me.displayName}</AppText>
            <AppText variant="subhead" muted>
              {[t(`common:roles.${me.role}`), household?.name].filter(Boolean).join(' · ')}
            </AppText>
          </View>
          <Chip icon="globe" tone="teal" label={me.language.toUpperCase()} />
        </Card>
      ) : null}

      <Card padded={false} testID="me-rest-card">
        <View style={styles.rest}>
          <AppText variant="caption" eyebrow color={semantic.success.text}>{t('me.nextRest')}</AppText>
          {next ? (
            <View style={styles.restLine}>
              <AppText variant="title" testID="me-next-rest">{f.date(next)}</AppText>
              <StatusPill tone="success" icon="check" label={f.status(resolveRestStatus(next, rest))} />
            </View>
          ) : (
            <AppText variant="headline" muted testID="me-next-rest">{t('me.noRest')}</AppText>
          )}
        </View>
        {swaps.length || leave ? (
          <ListGroup>
            {swaps.map((p) => (
              <ListRow key={p.id} icon="swap" tone="plum" testID={`me-swap-${p.id}`}
                title={p.swapTo ? `${f.date(p.date)} → ${f.date(p.swapTo)}` : f.date(p.date)}
                subtitle={t('me.waiting')}
                right={<StatusPill tone="warning" icon="clock" label={f.t('decision.status.pending')} />}
                onPress={go('/rest/propose')} />
            ))}
            {leave ? (
              <ListRow icon="home" tone="sky" testID="me-leave" chevron onPress={go('/rest/leave')}
                title={f.t(`leave.typeLabels.${leave.type}`)}
                subtitle={`${range(leave.from, leave.to)} · ${f.t('days', { count: daysInclusive(leave.from, leave.to) })}`} />
            ) : null}
          </ListGroup>
        ) : null}
      </Card>

      <ListGroup>
        <JourneyTarget id="me.rest" radius={0}>
          <ListRow large icon="rest" tone="teal" title={t('more.rest')} subtitle={f.pattern(rest.pattern)} chevron onPress={go('/rest')} testID="more-rest" />
        </JourneyTarget>
        {can(role, 'privateNotes.own') ? (
          <JourneyTarget id="me.notes" radius={0}>
            <ListRow large icon="note" tone="amber" title={t('more.notes')} subtitle={t('more.notesSub')} chevron onPress={go('/settings/notes')} testID="more-notes"
              right={<Icon name="lock" size={16} color={semantic.info.text} />} />
          </JourneyTarget>
        ) : null}
        <JourneyTarget id="me.language" radius={0}>
          <ListRow large icon="globe" tone="teal" title={t('settings:language.title')} subtitle={me ? languageName(me.language) : undefined}
            chevron onPress={go('/settings/language')} testID="me-language" />
        </JourneyTarget>
        <JourneyTarget id="me.help" radius={0}>
          <ListRow large icon="sos" tone="danger" title={t('me.help')} subtitle={t('hub.helpSub')} chevron onPress={go('/help')} testID="more-help" />
        </JourneyTarget>
        <ListRow large icon="shield" tone="sky" title={t('hub.privacy')} subtitle={t('me.privacySub')} chevron onPress={go('/help/privacy')} testID="more-privacy" />
      </ListGroup>

      <ListGroup>
        {role === 'helper' ? (
          <ListRow large icon="image" tone="plum" title={t('more.tour')} subtitle={t('more.tourSub')} chevron onPress={go('/household/tour')} testID="more-tour" />
        ) : null}
        <ListRow large icon="sliders" tone="sand" title={t('more.settings')} subtitle={t('hub.settingsSub')} chevron onPress={go('/settings')} testID="more-settings" />
      </ListGroup>
    </Screen>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  flex: { flex: 1 },
  rest: { padding: spacing.lg, gap: spacing.xs, backgroundColor: semantic.success.tint },
  restLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
});
