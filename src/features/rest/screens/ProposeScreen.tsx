import { Stack } from 'expo-router';
import { useMemo, useState } from 'react';

import { JourneyTarget } from '@/core/journey';
import { can } from '@/core/session/permissions';
import { radius } from '@/core/theme/tokens';
import { AppText, Button, EmptyState, Screen, SectionHeader, useToast } from '@/core/ui';
import type { RestProposal } from '../domain/types';
import { ProposalCard } from '../components/ProposalCard';
import { ProposalSheet } from '../components/ProposalSheet';
import { RestNotes } from '../components/RestNotes';
import { useRestFormat } from '../components/use-rest-format';
import { useActor } from '../hooks';
import { useRest } from '../store';

const byRecency = (a: RestProposal, b: RestProposal) =>
  Number(b.status === 'pending') - Number(a.status === 'pending') || b.date.localeCompare(a.date);

export function ProposeScreen() {
  const f = useRestFormat();
  const actor = useActor();
  const toast = useToast();
  const proposals = useRest((s) => s.proposals);
  const helper = can(actor.role, 'rest.propose');
  const list = useMemo(() => [...proposals].sort(byRecency), [proposals]);
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);

  return (
    <Screen title={f.t('propose.listTitle')} back testID="rest-propose">
      <Stack.Screen options={{ title: f.t('propose.listTitle'), headerShown: false }} />
      {helper ? (
        <JourneyTarget id="rest.propose" radius={radius.md}>
          <Button testID="propose-open" size="lg" block icon="swap" label={f.t('home.openPropose')} onPress={() => setOpen(true)} />
        </JourneyTarget>
      ) : (
        <AppText variant="subhead" muted testID="propose-readonly">{f.t('propose.readOnly')}</AppText>
      )}
      {sent ? <AppText testID="propose-message" variant="subhead" muted accessibilityLiveRegion="polite">{f.t('propose.sent')}</AppText> : null}
      <SectionHeader title={f.t('propose.historyTitle')} count={list.length || undefined} />
      {list.length === 0 ? (
        <EmptyState icon="swap" tone="plum" message={f.t('propose.none')} />
      ) : list.map((p) => <ProposalCard key={p.id} proposal={p} />)}
      <RestNotes />
      {helper ? (
        <ProposalSheet
          visible={open}
          onClose={() => setOpen(false)}
          onSent={() => {
            setOpen(false);
            setSent(true);
            toast.show({ message: f.t('propose.sent'), icon: 'send' });
          }}
        />
      ) : null}
    </Screen>
  );
}
