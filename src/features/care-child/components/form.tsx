import type { TFunction } from 'i18next';

import { useT } from '@/core/i18n';
import { colors } from '@/core/theme/tokens';
import { AppText, Chip, Row } from '@/core/ui';
import type { ActionResult } from '../store';

const DAYS = [1, 2, 3, 4, 5, 6, 0];

export function DayPicker({ value, onChange, testID }: { value: readonly number[]; onChange: (d: number[]) => void; testID?: string }) {
  const { t } = useT('careChild');
  const toggle = (d: number) => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d]);
  return (
    <Row wrap>
      {DAYS.map((d) => (
        <Chip key={d} label={t(`timetable.days.${d}`)} selected={value.includes(d)} onPress={() => toggle(d)} testID={`${testID ?? 'day'}-${d}`} />
      ))}
    </Row>
  );
}

export function OptionChips<K extends string>({ options, value, onChange, label, testID }: {
  options: readonly K[]; value: K; onChange: (k: K) => void; label: (k: K) => string; testID?: string;
}) {
  return (
    <Row wrap>
      {options.map((o) => (
        <Chip key={o} label={label(o)} selected={o === value} onPress={() => onChange(o)} testID={`${testID ?? 'opt'}-${o}`} />
      ))}
    </Row>
  );
}

/** Turn a failed store result into one readable message (field labels, or a known error). */
export function resultMessage(t: TFunction, r: ActionResult, vars: Record<string, string> = {}): string | null {
  if (r.ok) return null;
  const known = ['forbidden', 'notAuthorized', 'napInProgress', 'disabled', 'notFound'];
  const hit = r.issues.find((i) => known.includes(i));
  if (hit) return t(`errors.${hit}`, vars);
  const fields = [...new Set(r.issues.map((i) => i.split('.')[0]))].map((f) => t(`fields.${f}`));
  return t('errors.check', { fields: fields.join(', ') });
}

export function Message({ text, tone = 'info' }: { text: string | null; tone?: 'info' | 'error' }) {
  if (!text) return null;
  return (
    <AppText variant="caption" color={tone === 'error' ? colors.danger : colors.success} accessibilityLiveRegion="polite" testID="cc-message">
      {text}
    </AppText>
  );
}
