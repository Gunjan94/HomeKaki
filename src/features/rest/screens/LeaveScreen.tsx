import { Stack } from 'expo-router';
import { useMemo, useState } from 'react';

import { todayKey } from '@/core/data/clock';
import { AppText, Button, EmptyState, ListGroup, ListRow, Screen, SectionHeader, useToast } from '@/core/ui';
import { can } from '@/core/session/permissions';
import { leaveSummary, upcomingLeave } from '../domain/leave';
import { LEAVE_TYPES } from '../domain/types';
import { LeaveCard } from '../components/LeaveCard';
import { LeaveSheet } from '../components/LeaveSheet';
import { RestNotes } from '../components/RestNotes';
import { LEAVE_LOOK, useRestFormat } from '../components/use-rest-format';
import { useActor } from '../hooks';
import { useRest } from '../store';

export function LeaveScreen() {
  const f = useRestFormat();
  const actor = useActor();
  const toast = useToast();
  const leave = useRest((s) => s.leave);
  const today = todayKey();
  const canAdd = can(actor.role, 'rest.propose') || can(actor.role, 'rest.approve');
  const upcoming = useMemo(() => upcomingLeave(leave, today), [leave, today]);
  const past = useMemo(
    () => leave.filter((l) => !upcoming.includes(l)).sort((a, b) => b.from.localeCompare(a.from)),
    [leave, upcoming],
  );
  const summary = useMemo(() => leaveSummary(leave, Number(today.slice(0, 4))), [leave, today]);
  const [adding, setAdding] = useState(false);
  const [saved, setSaved] = useState(false);

  return (
    <Screen title={f.t('leave.title')} back testID="rest-leave">
      <Stack.Screen options={{ title: f.t('leave.title'), headerShown: false }} />
      {canAdd ? (
        <Button testID="leave-add" size="lg" block icon="plus" label={f.t('leave.add')} onPress={() => setAdding(true)} />
      ) : (
        <AppText variant="subhead" muted testID="leave-readonly">{f.t('leave.readOnly')}</AppText>
      )}
      {saved ? <AppText testID="leave-message" variant="subhead" muted accessibilityLiveRegion="polite">{f.t('leave.saved')}</AppText> : null}

      <SectionHeader title={f.t('leave.upcoming')} count={upcoming.length || undefined} />
      {upcoming.length === 0 ? (
        <EmptyState icon="calendar" tone="amber" message={f.t('leave.none')} />
      ) : upcoming.map((l) => <LeaveCard key={l.id} record={l} />)}

      <SectionHeader title={f.t('leave.summary')} />
      <ListGroup>
        {LEAVE_TYPES.map((lt) => (
          <ListRow key={lt} testID={`leave-summary-${lt}`} icon={LEAVE_LOOK[lt].icon} tone={LEAVE_LOOK[lt].tone}
            title={f.t(`leave.typeLabels.${lt}`)} value={f.t('days', { count: summary[lt] })} />
        ))}
      </ListGroup>

      {past.length > 0 ? (
        <>
          <SectionHeader title={f.t('leave.past')} count={past.length} />
          {past.map((l) => <LeaveCard key={l.id} record={l} />)}
        </>
      ) : null}

      <RestNotes />
      {canAdd ? (
        <LeaveSheet
          visible={adding}
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            setSaved(true);
            toast.show({ message: f.t('leave.saved'), icon: 'check-circle' });
          }}
        />
      ) : null}
    </Screen>
  );
}
