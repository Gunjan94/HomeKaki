import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { todayKey } from '@/core/data/clock';
import { JourneyTarget } from '@/core/journey';
import { useCurrentMember } from '@/core/session/session-store';
import { colors, radius, ramp, spacing } from '@/core/theme/tokens';
import { AppText, Button, Chip, Icon, SegmentedControl, Sheet, TextField } from '@/core/ui';
import { upcomingRestDates, upcomingWorkDates } from '../domain/schedule';
import { useActor, useRestState } from '../hooks';
import { useRest } from '../store';
import { useRestFormat } from './use-rest-format';

type Mode = 'swap' | 'plan';

function DateChoices({ label, dates, value, onChange, testID }: {
  label: string; dates: readonly string[]; value?: string; onChange: (d: string) => void; testID: string;
}) {
  const f = useRestFormat();
  return (
    <View style={styles.group}>
      <AppText variant="subhead" weight="semibold" color={ramp.sand[800]}>{label}</AppText>
      {dates.length === 0 ? (
        <AppText variant="subhead" muted>{f.t('propose.noOptions')}</AppText>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {dates.map((d) => <Chip key={d} testID={`${testID}-${d}`} label={f.date(d)} selected={value === d} onPress={() => onChange(d)} />)}
        </ScrollView>
      )}
    </View>
  );
}

function DayBox({ caption, date, active }: { caption: string; date?: string; active?: boolean }) {
  const f = useRestFormat();
  return (
    <View style={[styles.box, active && styles.boxActive]}>
      <AppText variant="caption" muted>{caption}</AppText>
      <AppText variant="headline" color={date ? colors.text : colors.textTertiary} numberOfLines={2} style={styles.center}>
        {date ? f.date(date) : f.t('propose.pick')}
      </AppText>
    </View>
  );
}

export interface ProposalSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Called after a proposal was sent; the sheet closes itself. */
  onSent: () => void;
}

/** Helper: swap a rest day to another day, or ask for an extra one. */
export function ProposalSheet({ visible, onClose, onSent }: ProposalSheetProps) {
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
  const [error, setError] = useState<string>();

  const restDates = useMemo(() => upcomingRestDates(today, state, 6), [today, state]);
  const workDates = useMemo(() => upcomingWorkDates(today, state, 24), [today, state]);
  const ready = mode === 'swap' ? !!date && !!swapTo : !!date;

  const reset = () => {
    setDate(undefined);
    setSwapTo(undefined);
    setError(undefined);
  };
  const pickMode = (m: Mode) => {
    setMode(m);
    reset();
  };

  const submit = () => {
    if (!date) return;
    const r = propose({ date, ...(mode === 'swap' && swapTo ? { swapTo } : {}), note: { text: note, lang } }, actor);
    if (!r.ok) {
      setError(f.t(`propose.errors.${r.error}`));
      return;
    }
    reset();
    setNote('');
    onSent();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={f.t('propose.title')}
      subtitle={f.pattern(state.pattern)}
      icon="swap"
      tone="plum"
      testID="propose-sheet"
      footer={
        <JourneyTarget id="rest.propose.send" radius={radius.md}>
          <Button testID="propose-submit" size="lg" block icon="send" label={f.t('propose.submit')} disabled={!ready} onPress={submit} />
        </JourneyTarget>
      }
    >
      <SegmentedControl
        value={mode}
        onChange={pickMode}
        options={[
          { value: 'swap', label: f.t('propose.modeSwap'), testID: 'mode-swap' },
          { value: 'plan', label: f.t('propose.modePlan'), testID: 'mode-plan' },
        ]}
      />
      {mode === 'swap' ? (
        <>
          <View style={styles.pair}>
            <DayBox caption={f.t('status.restFull')} date={date} />
            <Icon name="arrow-r" size={22} color={colors.textMuted} />
            <DayBox caption={f.t('propose.toDay')} date={swapTo} active />
          </View>
          <DateChoices testID="from" label={f.t('propose.fromDay')} dates={restDates} value={date} onChange={setDate} />
          <DateChoices testID="to" label={f.t('propose.toDay')} dates={workDates} value={swapTo} onChange={setSwapTo} />
        </>
      ) : (
        <DateChoices testID="plan" label={f.t('propose.planDay')} dates={workDates} value={date} onChange={setDate} />
      )}
      <TextField testID="propose-note" label={f.t('propose.note')} value={note} onChangeText={setNote} multiline />
      {error ? (
        <AppText testID="propose-message" variant="subhead" color={colors.danger} accessibilityLiveRegion="polite">{error}</AppText>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  chips: { gap: spacing.sm, paddingRight: spacing.lg },
  pair: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  box: {
    flex: 1, minHeight: 72, alignItems: 'center', justifyContent: 'center', gap: 2, padding: spacing.md,
    borderRadius: radius.md, borderWidth: 1.5, borderColor: ramp.sand[200], backgroundColor: colors.surface,
  },
  boxActive: { borderWidth: 2, borderColor: ramp.teal[500], backgroundColor: ramp.teal[50] },
  center: { textAlign: 'center' },
});
