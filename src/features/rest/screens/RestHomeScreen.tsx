import { router, Stack } from 'expo-router';

import { todayKey } from '@/core/data/clock';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { AppText, Card, EmptyState, ListRow, Pill, Row, Screen, SectionHeader } from '@/core/ui';
import { upcomingLeave } from '../domain/leave';
import { monthRestDays, resolveRestStatus } from '../domain/schedule';
import { LeaveCard } from '../components/LeaveCard';
import { ProposalCard } from '../components/ProposalCard';
import { RestNotes } from '../components/RestNotes';
import { STATUS_ICON, STATUS_TONE, useRestFormat } from '../components/use-rest-format';
import { useRestState } from '../hooks';

export function RestHomeScreen() {
  const f = useRestFormat();
  const role = useCurrentRole();
  const state = useRestState();
  const today = todayKey();
  const [year, month] = today.split('-').map(Number);
  const todayStatus = resolveRestStatus(today, state);
  const days = monthRestDays(year, month, state);
  const pending = state.proposals.filter((p) => p.status === 'pending');
  const leave = upcomingLeave(state.leave, today).slice(0, 3);

  return (
    <Screen title={f.t('title')} subtitle={f.pattern(state.pattern)} testID="rest-home">
      <Stack.Screen options={{ title: f.t('title') }} />
      <Card tone={todayStatus === 'work' ? 'default' : 'success'}>
        <Row>
          <AppText variant="title">{STATUS_ICON[todayStatus]}</AppText>
          <AppText variant="bodyLarge" bold testID="rest-today">{f.t('todayStatus', { status: f.status(todayStatus) })}</AppText>
        </Row>
      </Card>

      <SectionHeader title={f.t('home.thisMonth')} />
      <Card>
        {days.length === 0 ? <EmptyState icon="🌙" message={f.t('home.noRestDays')} /> : null}
        {days.map((d) => (
          <ListRow
            key={d.dateKey}
            testID={`rest-day-${d.dateKey}`}
            icon={STATUS_ICON[d.status]}
            title={f.date(d.dateKey)}
            right={<Pill label={f.status(d.status)} tone={STATUS_TONE[d.status]} />}
          />
        ))}
      </Card>

      {pending.length > 0 ? (
        <>
          <SectionHeader title={f.t('home.pending')} />
          {pending.map((p) => <ProposalCard key={p.id} proposal={p} />)}
        </>
      ) : null}

      <SectionHeader title={f.t('home.upcomingLeave')} />
      {leave.length === 0 ? <AppText muted>{f.t('home.noLeave')}</AppText> : leave.map((l) => <LeaveCard key={l.id} record={l} />)}

      <Card>
        <ListRow icon="🗓️" title={f.t('home.openSettings')} subtitle={f.pattern(state.pattern)} testID="rest-open-settings"
          onPress={() => router.push('/rest/settings' as never)} />
        <ListRow icon="🔁" title={f.t(can(role, 'rest.propose') ? 'home.openPropose' : 'home.openProposals')} testID="rest-open-propose"
          onPress={() => router.push('/rest/propose' as never)} />
        <ListRow icon="🧳" title={f.t('home.openLeave')} testID="rest-open-leave" onPress={() => router.push('/rest/leave' as never)} />
      </Card>

      <RestNotes />
    </Screen>
  );
}
