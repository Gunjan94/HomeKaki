import { router } from 'expo-router';

import { now } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentMember, useCurrentRole, useSession } from '@/core/session/session-store';
import { AppText, Button, Card, ListRow, Pill, Screen, SectionHeader } from '@/core/ui';
import { careSummary, CULTURE_ICON, HOME_ICON } from '../components/ProfileForm';
import { NavTitle } from '../components/NavTitle';
import { formatCode, inviteStatus } from '../domain/invite';
import { useHouseholdStore } from '../store';

export function HouseholdScreen() {
  const { t } = useT('household');
  const household = useSession((s) => s.household);
  const members = useSession((s) => s.members);
  const me = useCurrentMember();
  const role = useCurrentRole();
  const invites = useHouseholdStore((s) => s.invites);
  const revoke = useHouseholdStore((s) => s.revokeInvite);
  const at = now();
  const pending = invites.filter((i) => i.householdId === household?.id && inviteStatus(i, at) === 'pending');

  if (!household) {
    return (
      <Screen title={t('profile.title')}>
        <NavTitle title={t('profile.title')} />
        <Button label={t('more.newHousehold')} icon="➕" onPress={() => router.push('/household/onboarding' as never)} />
      </Screen>
    );
  }

  return (
    <Screen title={household.name} subtitle={`${HOME_ICON[household.homeType]} ${t(`homeType.${household.homeType}`)}`} testID="household-screen">
      <NavTitle title={t('profile.title')} />
      <Card>
        <AppText variant="caption" muted>{t('profile.cultures')}</AppText>
        <AppText>{household.cultures.map((c) => `${CULTURE_ICON[c]} ${t(`culture.${c}`)}`).join(' · ') || '—'}</AppText>
        <AppText variant="caption" muted>{t('profile.care')}</AppText>
        <AppText testID="household-care">{careSummary(household.care, t)}</AppText>
        <AppText variant="caption" muted>{t('profile.restDay')}</AppText>
        <AppText>{household.restDayOfWeek === undefined ? t('profile.noRestDay') : t(`day.${household.restDayOfWeek}`)}</AppText>
        {can(role, 'household.manage') ? (
          <Button testID="household-edit" kind="secondary" icon="✏️" label={t('profile.edit')} onPress={() => router.push('/household/edit' as never)} />
        ) : null}
      </Card>

      <SectionHeader
        title={t('profile.members')}
        right={can(role, 'members.invite') ? (
          <Button testID="household-invite" compact label={t('more.invite')} icon="✉️" onPress={() => router.push('/household/invite' as never)} />
        ) : undefined}
      />
      <Card>
        {members.map((m) => (
          <ListRow
            key={m.id}
            testID={`member-${m.id}`}
            icon={m.avatarEmoji}
            title={m.displayName}
            subtitle={m.id === me?.id ? t('member.you') : undefined}
            right={<Pill label={t(`roles.${m.role}`)} tone={m.role === 'helper' ? 'info' : 'neutral'} />}
            onPress={() => router.push(`/household/member/${m.id}` as never)}
          />
        ))}
      </Card>

      {can(role, 'members.invite') && pending.length > 0 ? (
        <>
          <SectionHeader title={t('profile.pendingInvites')} />
          <Card>
            {pending.map((i) => (
              <ListRow
                key={i.code}
                testID={`invite-${i.code}`}
                icon="⏳"
                title={`${i.displayName} · ${t(`roles.${i.role}`)}`}
                subtitle={`${formatCode(i.code)} · ${t('profile.expires', { date: i.expiresAt.slice(0, 10) })}`}
                right={<Button compact kind="ghost" label={t('profile.revoke')} onPress={() => revoke(i.code)} />}
              />
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
