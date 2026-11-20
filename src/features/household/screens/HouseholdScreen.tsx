import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { now } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { JourneyTarget } from '@/core/journey/JourneyTarget';
import { can } from '@/core/session/permissions';
import { useCurrentMember, useCurrentRole, useSession } from '@/core/session/session-store';
import { ramp, spacing } from '@/core/theme/tokens';
import {
  AppText, Avatar, Button, Card, EmptyState, IconTile, ListGroup, ListRow, Screen, SectionHeader, Sheet, StatusPill,
} from '@/core/ui';
import { useRest } from '@/features/rest/store';
import { formatSGD, pendingSpends, walletBalance } from '@/features/shopping/domain/petty-cash';
import { useWallet } from '@/features/shopping/wallet-store';
import { CountBadge } from '../components/CountBadge';
import { languageName } from '../components/language';
import { formatCode, inviteStatus, type Invite } from '../domain/invite';
import { useHouseholdStore } from '../store';

const go = (href: string) => () => router.push(href as never);

/** Family "Household" tab: the home, its people, and the links to rest, money, settings and privacy. */
export function HouseholdScreen() {
  const { t } = useT('household');
  const household = useSession((s) => s.household);
  const members = useSession((s) => s.members);
  const me = useCurrentMember();
  const role = useCurrentRole();
  const invites = useHouseholdStore((s) => s.invites);
  const revoke = useHouseholdStore((s) => s.revokeInvite);
  const topUps = useWallet((s) => s.topUps);
  const spends = useWallet((s) => s.spends);
  const proposals = useRest((s) => s.proposals);
  const [open, setOpen] = useState<Invite | null>(null);
  const at = now();

  const settingsButton = (
    <Button kind="ghost" size="sm" iconOnly icon="sliders" label={t('more.settings')} onPress={go('/settings')} testID="household-settings-button" />
  );

  if (!household) {
    return (
      <Screen title={t('profile.title')} headerRight={settingsButton} testID="household-screen">
        <Card padded={false}>
          <EmptyState icon="home" tone="coral" title={t('hub.noHousehold')} message={t('hub.noHouseholdBody')}
            actionLabel={t('more.newHousehold')} onAction={go('/household/onboarding')} testID="household-empty" />
        </Card>
        <ListGroup>
          <ListRow icon="user" tone="sand" title={t('more.signIn')} onPress={go('/household/sign-in')} testID="more-sign-in" />
        </ListGroup>
      </Screen>
    );
  }

  const canInvite = can(role, 'members.invite');
  const pending = canInvite ? invites.filter((i) => i.householdId === household.id && inviteStatus(i, at) === 'pending') : [];
  const toApprove = pendingSpends(spends).length;
  const balance = formatSGD(walletBalance(topUps, spends));
  const swaps = proposals.filter((p) => p.status === 'pending').length;
  const restDay = household.restDayOfWeek === undefined ? t('profile.noRestDay') : t(`day.${household.restDayOfWeek}`);
  const homeLine = [household.address, t(`homeType.${household.homeType}`)].filter(Boolean).join(' · ');

  return (
    <Screen title={t('profile.title')} headerRight={settingsButton} testID="household-screen">
      <Card onPress={go('/household/profile')} accessibilityLabel={`${household.name}, ${homeLine}`} testID="household-home" style={styles.home}>
        <IconTile name="home" tone="coral" size="lg" />
        <View style={styles.flex}>
          <AppText variant="headline">{household.name}</AppText>
          <AppText variant="subhead" muted>{homeLine}</AppText>
        </View>
      </Card>

      <View style={styles.section}>
        <SectionHeader
          title={t('hub.people')}
          count={pending.length ? t('hub.peopleCount', { members: members.length, invited: pending.length }) : members.length}
          right={canInvite ? (
            <JourneyTarget id="household.invite" radius={12}>
              <Button kind="secondary" size="sm" icon="plus" label={t('hub.invite')} onPress={go('/household/invite')} testID="household-invite" />
            </JourneyTarget>
          ) : undefined}
        />
        <ListGroup>
          {members.map((m) => (
            <ListRow
              key={m.id}
              testID={`member-${m.id}`}
              leading={<Avatar name={m.displayName} role={m.role} size={40} />}
              title={m.id === me?.id ? `${m.displayName} · ${t('hub.you')}` : m.displayName}
              subtitle={`${t(`common:roles.${m.role}`)} · ${languageName(m.language)}`}
              onPress={go(`/household/member/${m.id}`)}
            />
          ))}
          {pending.map((i) => (
            <ListRow
              key={i.code}
              testID={`invite-${i.code}`}
              leading={<Avatar name={i.displayName} role={i.role} size={40} />}
              title={i.displayName}
              subtitle={t('hub.inviteSub', { role: t(`common:roles.${i.role}`), date: i.expiresAt.slice(0, 10) })}
              right={<StatusPill label={t('hub.pending')} tone="warning" icon="clock" />}
              onPress={() => setOpen(i)}
            />
          ))}
        </ListGroup>
      </View>

      <ListGroup>
        <JourneyTarget id="household.rest" radius={0}>
          <ListRow icon="rest" tone="sand" title={t('more.rest')} testID="more-rest"
            subtitle={swaps ? t('hub.restReview', { day: restDay, count: swaps }) : t('hub.restSub', { day: restDay })}
            right={swaps ? <CountBadge count={swaps} /> : undefined} chevron onPress={go('/rest')} />
        </JourneyTarget>
        <JourneyTarget id="household.money" radius={0}>
          <ListRow icon="wallet" tone="teal" title={t('more.money')} testID="more-money"
            subtitle={toApprove ? t('hub.moneyPending', { balance, count: toApprove }) : t('hub.moneySub', { balance })}
            right={toApprove ? <CountBadge count={toApprove} /> : undefined} chevron onPress={go('/shopping/money')} />
        </JourneyTarget>
        <ListRow icon="ask" tone="coral" title={t('more.requests')} subtitle={t('hub.requestsSub')} onPress={go('/tasks/requests')} testID="more-requests" />
        <ListRow icon="package" tone="amber" title={t('more.pantry')} subtitle={t('hub.pantrySub')} onPress={go('/shopping/pantry')} testID="more-pantry" />
        <ListRow icon="gift" tone="coral" title={t('more.culture')} subtitle={t('hub.cultureSub')} onPress={go('/culture')} testID="more-culture" />
      </ListGroup>

      <ListGroup>
        <ListRow icon="sliders" tone="sand" title={t('more.settings')} subtitle={t('hub.settingsSub')} onPress={go('/settings')} testID="more-settings" />
        <ListRow icon="shield" tone="sky" title={t('hub.privacy')} subtitle={t('hub.privacySub')} onPress={go('/help/privacy')} testID="more-privacy" />
        <ListRow icon="sos" tone="danger" title={t('more.help')} subtitle={t('hub.helpSub')} onPress={go('/help')} testID="more-help" />
      </ListGroup>

      <Sheet visible={!!open} onClose={() => setOpen(null)} title={open?.displayName ?? ''} subtitle={open ? t(`common:roles.${open.role}`) : undefined}
        icon="send" testID="invite-sheet"
        footer={open ? (
          <Button kind="dangerSoft" block label={t('profile.revoke')} icon="x" testID="invite-revoke"
            onPress={() => { revoke(open.code); setOpen(null); }} />
        ) : undefined}
      >
        {open ? (
          <View style={styles.sheetBody}>
            <AppText variant="caption" muted>{t('invite.code')}</AppText>
            <AppText variant="title1" tabular selectable>{formatCode(open.code)}</AppText>
            <AppText variant="subhead" color={ramp.sand[700]}>{t('profile.expires', { date: open.expiresAt.slice(0, 10) })}</AppText>
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  home: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  flex: { flex: 1 },
  section: { gap: spacing.sm },
  sheetBody: { gap: spacing.xs, alignItems: 'flex-start' },
});
