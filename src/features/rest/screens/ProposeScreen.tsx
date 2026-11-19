import { Stack } from 'expo-router';
import { useMemo, useState } from 'react';

import { todayKey } from '@/core/data/clock';
import { can } from '@/core/session/permissions';
import { useCurrentMember } from '@/core/session/session-store';
import { AppText, Button, Card, Chip, EmptyState, Row, Screen, SectionHeader, TextField } from '@/core/ui';
import { upcomingRestDates, upcomingWorkDates } from '../domain/schedule';
import type { RestProposal } from '../domain/types';
import { ProposalCard } from '../components/ProposalCard';
import { RestNotes } from '../components/RestNotes';
import { useRestFormat } from '../components/use-rest-format';
import { useActor, useRestState } from '../hooks';
import { useRest } from '../store';

type Mode = 'swap' | 'plan';

function DateChoices({ dates, value, onChange, testID }: { dates: readonly string[]; value?: string; onChange: (d: string) => void; testID: string }) {
  const f = useRestFormat();
  if (dates.length === 0) return <AppText muted>{f.t('propose.noOptions')}</AppText>;
  return (
    <Row wrap>
      {dates.map((d) => <Chip key={d} testID={`${testID}-${d}`} label={f.date(d)} selected={value === d} onPress={() => onChange(d)} />)}
    </Row>
  );
}

const byRecency = (a: RestProposal, b: RestProposal) =>
  Number(b.status === 'pending') - Number(a.status === 'pending') || b.date.localeCompare(a.date);

function ProposalForm() {
  const f = useRestFormat();
  const actor = useActor();
  const lang = useCurrentMember()?.language ?? 'en';
  const state = useRestState();
  const propose = useRest((s) => s.propose);
  const today = todayKey();
  const [mode, setMode] = useState<Mode>('swap');
  const [date, setDate] = useState<string>();
  const [swapTo, setSwapTo] = useState<string>();
  const [note, setNote] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();

  const restDates = useMemo(() => upcomingRestDates(today, state, 6), [today, state]);
  const workDates = useMemo(() => upcomingWorkDates(today, state, 24), [today, state]);
  const ready = mode === 'swap' ? !!date && !!swapTo : !!date;

  const pickMode = (m: Mode) => {
    setMode(m);
    setDate(undefined);
    setSwapTo(undefined);
    setMessage(undefined);
  };

  const submit = () => {
    if (!date) return;
    const r = propose({ date, ...(mode === 'swap' && swapTo ? { swapTo } : {}), note: { text: note, lang } }, actor);
    if (r.ok) {
      setMessage({ ok: true, text: f.t('propose.sent') });
      setDate(undefined);
      setSwapTo(undefined);
      setNote('');
    } else {
      setMessage({ ok: false, text: f.t(`propose.errors.${r.error}`) });
    }
  };

  return (
    <Card>
      <Row wrap>
        <Chip testID="mode-swap" label={f.t('propose.modeSwap')} selected={mode === 'swap'} onPress={() => pickMode('swap')} />
        <Chip testID="mode-plan" label={f.t('propose.modePlan')} selected={mode === 'plan'} onPress={() => pickMode('plan')} />
      </Row>
      {mode === 'swap' ? (
        <>
          <AppText bold>{f.t('propose.fromDay')}</AppText>
          <DateChoices testID="from" dates={restDates} value={date} onChange={setDate} />
          <AppText bold>{f.t('propose.toDay')}</AppText>
          <DateChoices testID="to" dates={workDates} value={swapTo} onChange={setSwapTo} />
        </>
      ) : (
        <>
          <AppText bold>{f.t('propose.planDay')}</AppText>
          <DateChoices testID="plan" dates={workDates} value={date} onChange={setDate} />
        </>
      )}
      <TextField testID="propose-note" label={f.t('propose.note')} value={note} onChangeText={setNote} multiline />
      {message ? <AppText testID="propose-message" bold={!message.ok}>{message.text}</AppText> : null}
      <Button testID="propose-submit" icon="📨" label={f.t('propose.submit')} disabled={!ready} onPress={submit} />
    </Card>
  );
}

export function ProposeScreen() {
  const f = useRestFormat();
  const actor = useActor();
  const proposals = useRest((s) => s.proposals);
  const helper = can(actor.role, 'rest.propose');
  const list = useMemo(() => [...proposals].sort(byRecency), [proposals]);

  return (
    <Screen title={helper ? f.t('propose.title') : f.t('propose.listTitle')} testID="rest-propose">
      <Stack.Screen options={{ title: f.t('propose.listTitle') }} />
      {helper ? <ProposalForm /> : <AppText muted testID="propose-readonly">{f.t('propose.readOnly')}</AppText>}
      <SectionHeader title={f.t('propose.listTitle')} />
      {list.length === 0 ? <EmptyState icon="🔁" message={f.t('propose.none')} /> : list.map((p) => <ProposalCard key={p.id} proposal={p} />)}
      <RestNotes />
    </Screen>
  );
}
