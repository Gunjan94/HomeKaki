import { Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { can } from '@/core/session/permissions';
import { colors, ramp, spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, Chip, IconTile, Screen, SectionHeader, SegmentedControl } from '@/core/ui';
import type { HalfDay, HalfPart, RestPattern } from '../domain/types';
import { parsePattern } from '../domain/validation';
import { RestNotes } from '../components/RestNotes';
import { useRestFormat } from '../components/use-rest-format';
import { useActor, useRestState } from '../hooks';
import { useRest } from '../store';

const DAYS = [0, 1, 2, 3, 4, 5, 6] as const;
type Mode = RestPattern['kind'];

function DayChips({ value, onChange, testID }: { value: number; onChange: (d: number) => void; testID: string }) {
  const { t } = useRestFormat();
  return (
    <View style={styles.chips}>
      {DAYS.map((d) => (
        <Chip key={d} testID={`${testID}-${d}`} label={t(`weekdays.${d}`)} selected={value === d} onPress={() => onChange(d)} />
      ))}
    </View>
  );
}

function HalfPicker({ label, value, onChange, testID }: { label: string; value: HalfDay; onChange: (h: HalfDay) => void; testID: string }) {
  const { t } = useRestFormat();
  return (
    <Card style={styles.half}>
      <AppText variant="headline">{label}</AppText>
      <DayChips testID={testID} value={value.dayOfWeek} onChange={(dayOfWeek) => onChange({ ...value, dayOfWeek })} />
      <SegmentedControl
        value={value.part}
        onChange={(part: HalfPart) => onChange({ ...value, part })}
        options={(['am', 'pm'] as const).map((part) => ({ value: part, label: t(`settings.${part}`), testID: `${testID}-${part}` }))}
      />
    </Card>
  );
}

export function RestSettingsScreen() {
  const f = useRestFormat();
  const actor = useActor();
  const { pattern } = useRestState();
  const setPattern = useRest((s) => s.setPattern);
  const editable = can(actor.role, 'rest.configure');

  const [mode, setMode] = useState<Mode>(pattern?.kind ?? 'full');
  const [fullDay, setFullDay] = useState(pattern?.kind === 'full' ? pattern.dayOfWeek : 0);
  const [halves, setHalves] = useState<readonly [HalfDay, HalfDay]>(
    pattern?.kind === 'halfDays' ? pattern.halves : [{ dayOfWeek: 3, part: 'pm' }, { dayOfWeek: 0, part: 'pm' }],
  );
  const [saved, setSaved] = useState(false);

  const draft: RestPattern = mode === 'full' ? { kind: 'full', dayOfWeek: fullDay } : { kind: 'halfDays', halves };
  const valid = parsePattern(draft) !== null;
  const edit = <T,>(fn: (v: T) => void) => (v: T) => {
    setSaved(false);
    fn(v);
  };

  return (
    <Screen
      title={f.t('settings.title')}
      back
      testID="rest-settings"
      footer={editable ? (
        <Button testID="rest-save" size="lg" block label={saved ? f.t('settings.saved') : f.t('settings.save')} icon={saved ? 'check' : undefined}
          disabled={!valid} onPress={() => setSaved(setPattern(draft, actor))} />
      ) : undefined}
    >
      <Stack.Screen options={{ title: f.t('settings.title'), headerShown: false }} />
      <Card style={styles.current}>
        <IconTile name="rest" tone="success" />
        <View style={styles.flex}>
          <AppText variant="caption" muted>{f.t('settings.current')}</AppText>
          <AppText variant="headline" testID="rest-current-pattern">{f.pattern(pattern)}</AppText>
        </View>
      </Card>

      {editable ? (
        <>
          <SegmentedControl
            value={mode}
            onChange={edit(setMode)}
            options={[
              { value: 'full', label: f.t('settings.full'), testID: 'mode-full' },
              { value: 'halfDays', label: f.t('settings.halfDays'), testID: 'mode-half' },
            ]}
          />
          {mode === 'full' ? (
            <>
              <SectionHeader title={f.t('settings.chooseDay')} />
              <DayChips testID="full-day" value={fullDay} onChange={edit(setFullDay)} />
            </>
          ) : (
            <>
              <HalfPicker testID="half-a" label={f.t('settings.firstHalf')} value={halves[0]} onChange={edit((h: HalfDay) => setHalves([h, halves[1]]))} />
              <HalfPicker testID="half-b" label={f.t('settings.secondHalf')} value={halves[1]} onChange={edit((h: HalfDay) => setHalves([halves[0], h]))} />
              {!valid ? (
                <AppText variant="subhead" color={colors.danger} testID="rest-same-day">{f.t('settings.sameDay')}</AppText>
              ) : null}
            </>
          )}
        </>
      ) : (
        <AppText variant="subhead" muted testID="rest-settings-readonly">{f.t('settings.readOnly')}</AppText>
      )}

      <RestNotes />
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  half: { gap: spacing.md },
  current: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 1, borderColor: ramp.sand[200] },
  flex: { flex: 1 },
});
