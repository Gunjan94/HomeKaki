import { router, Stack } from 'expo-router';
import { useState } from 'react';

import { todayKey } from '@/core/data/clock';
import { JourneyTarget } from '@/core/journey';
import { can } from '@/core/session/permissions';
import { useCurrentRole } from '@/core/session/session-store';
import { radius } from '@/core/theme/tokens';
import { Button, EmptyState, ListGroup, ListRow, Screen, SectionHeader, StatusPill, useToast } from '@/core/ui';
import { upcomingLeave } from '../domain/leave';
import { monthRestDays } from '../domain/schedule';
import { LeaveCard } from '../components/LeaveCard';
import { ProposalCard } from '../components/ProposalCard';
import { ProposalSheet } from '../components/ProposalSheet';
import { RestNotes } from '../components/RestNotes';
import { RestSummaryCard } from '../components/RestSummaryCard';
import { STATUS_LOOK, STATUS_TONE, useRestFormat } from '../components/use-rest-format';
import { useRestState } from '../hooks';

export function RestHomeScreen() {
  const f = useRestFormat();
  const role = useCurrentRole();
  const toast = useToast();
  const state = useRestState();
  const [proposing, setProposing] = useState(false);
  const today = todayKey();
  const [year, month] = today.split('-').map(Number);
  const days = monthRestDays(year, month, state);
  const pending = state.proposals.filter((p) => p.status === 'pending');
  const leave = upcomingLeave(state.leave, today).slice(0, 3);
  const helper = can(role, 'rest.propose');

  return (
    <Screen title={f.t('title')} back testID="rest-home">
      <Stack.Screen options={{ title: f.t('title'), headerShown: false }} />
      <RestSummaryCard withRows={false} onPress={null} />

      {helper ? (
        <JourneyTarget id="rest.propose" radius={radius.md}>
          <Button testID="rest-propose-open" size="lg" block icon="swap" label={f.t('home.openPropose')} onPress={() => setProposing(true)} />
        </JourneyTarget>
      ) : null}

      {pending.length > 0 ? (
        <>
          <SectionHeader title={f.t('home.pending')} count={pending.length} badge={can(role, 'rest.approve')} />
          {pending.map((p) => <ProposalCard key={p.id} proposal={p} />)}
        </>
      ) : null}

      <SectionHeader title={f.t('home.thisMonth')} icon="calendar" count={days.length || undefined} />
      {days.length === 0 ? (
        <EmptyState icon="rest" message={f.t('home.noRestDays')} />
      ) : (
        <ListGroup>
          {days.map((d) => (
            <ListRow
              key={d.dateKey}
              testID={`rest-day-${d.dateKey}`}
              icon={STATUS_LOOK[d.status].icon}
              tone={STATUS_LOOK[d.status].tone}
              title={f.date(d.dateKey)}
              right={<StatusPill label={f.status(d.status)} tone={STATUS_TONE[d.status]} />}
            />
          ))}
        </ListGroup>
      )}

      <SectionHeader title={f.t('home.upcomingLeave')} icon="calendar" />
      {leave.length === 0 ? (
        <EmptyState icon="calendar" tone="amber" message={f.t('home.noLeave')} />
      ) : leave.map((l) => <LeaveCard key={l.id} record={l} />)}

      <ListGroup>
        <ListRow icon="sliders" tone="sand" title={f.t('home.openSettings')} subtitle={f.pattern(state.pattern)} testID="rest-open-settings"
          onPress={() => router.push('/rest/settings' as never)} />
        <ListRow icon="swap" tone="plum" title={f.t('home.openProposals')} testID="rest-open-propose"
          onPress={() => router.push('/rest/propose' as never)} />
        <ListRow icon="calendar" tone="amber" title={f.t('home.openLeave')} testID="rest-open-leave"
          onPress={() => router.push('/rest/leave' as never)} />
      </ListGroup>

      <RestNotes />
      <ProposalSheet
        visible={proposing}
        onClose={() => setProposing(false)}
        onSent={() => {
          setProposing(false);
          toast.show({ message: f.t('propose.sent'), icon: 'send' });
        }}
      />
    </Screen>
  );
}
