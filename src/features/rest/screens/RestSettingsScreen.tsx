import { Stack } from 'expo-router';
import { useState } from 'react';

import { can } from '@/core/session/permissions';
import { AppText, Button, Card, Chip, Row, Screen, SectionHeader } from '@/core/ui';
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
    <Row wrap>
      {DAYS.map((d) => (
        <Chip key={d} testID={`${testID}-${d}`} label={t(`weekdays.${d}`)} selected={value === d} onPress={() => onChange(d)} />
      ))}
    </Row>
  );
}

function HalfPicker({ label, value, onChange, testID }: { label: string; value: HalfDay; onChange: (h: HalfDay) => void; testID: string }) {
  const { t } = useRestFormat();
  return (
    <Card>
      <AppText bold>{label}</AppText>
      <DayChips testID={testID} value={value.dayOfWeek} onChange={(dayOfWeek) => onChange({ ...value, dayOfWeek })} />
      <Row>
        {(['am', 'pm'] as const satisfies readonly HalfPart[]).map((part) => (
          <Chip key={part} testID={`${testID}-${part}`} label={t(`settings.${part}`)} selected={value.part === part}
            onPress={() => onChange({ ...value, part })} />
        ))}
      </Row>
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
    <Screen title={f.t('settings.title')} testID="rest-settings">
      <Stack.Screen options={{ title: f.t('settings.title') }} />
      <Card>
        <AppText variant="caption" muted>{f.t('settings.current')}</AppText>
        <AppText variant="bodyLarge" bold testID="rest-current-pattern">{f.pattern(pattern)}</AppText>
      </Card>

      {editable ? (
        <>
          <Row>
            <Chip testID="mode-full" label={f.t('settings.full')} selected={mode === 'full'} onPress={() => edit(setMode)('full')} />
            <Chip testID="mode-half" label={f.t('settings.halfDays')} selected={mode === 'halfDays'} onPress={() => edit(setMode)('halfDays')} />
          </Row>
          {mode === 'full' ? (
            <>
              <SectionHeader title={f.t('settings.chooseDay')} />
              <DayChips testID="full-day" value={fullDay} onChange={edit(setFullDay)} />
            </>
          ) : (
            <>
              <HalfPicker testID="half-a" label={f.t('settings.firstHalf')} value={halves[0]} onChange={edit((h: HalfDay) => setHalves([h, halves[1]]))} />
              <HalfPicker testID="half-b" label={f.t('settings.secondHalf')} value={halves[1]} onChange={edit((h: HalfDay) => setHalves([halves[0], h]))} />
              {!valid ? <AppText variant="caption" testID="rest-same-day">{f.t('settings.sameDay')}</AppText> : null}
            </>
          )}
          <Button testID="rest-save" label={saved ? f.t('settings.saved') : f.t('settings.save')} icon={saved ? '✓' : undefined}
            disabled={!valid} onPress={() => setSaved(setPattern(draft, actor))} />
        </>
      ) : (
        <AppText muted testID="rest-settings-readonly">{f.t('settings.readOnly')}</AppText>
      )}

      <RestNotes />
    </Screen>
  );
}
