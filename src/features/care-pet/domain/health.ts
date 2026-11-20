import type { AlertSeverity } from '@/core/alerts/store';
import type { IconName } from '@/core/ui/icons/paths';
import type { Symptom } from './schemas';

export const SYMPTOM_ICONS: Readonly<Record<Symptom, IconName>> = {
  vomiting: 'alert', notEating: 'utensils', injury: 'medical', diarrhoea: 'drop', lethargy: 'moon', other: 'help',
};

/** Alerts render their icon as text (core alerts contract), so they keep an emoji. */
export const SYMPTOM_EMOJI: Readonly<Record<Symptom, string>> = {
  vomiting: '🤮', notEating: '🍽️', injury: '🩹', diarrhoea: '💩', lethargy: '😴', other: '❗',
};

/** MP7 — injuries are urgent; other symptoms are warnings the family should look at today. */
export function healthAlertSeverity(symptom: Symptom): AlertSeverity {
  return symptom === 'injury' ? 'urgent' : 'warning';
}
