import type { AlertSeverity } from '@/core/alerts/store';
import type { Symptom } from './schemas';

export const SYMPTOM_ICONS: Readonly<Record<Symptom, string>> = {
  vomiting: '🤮', notEating: '🍽️', injury: '🩹', diarrhoea: '💩', lethargy: '😴', other: '❗',
};

/** MP7 — injuries are urgent; other symptoms are warnings the family should look at today. */
export function healthAlertSeverity(symptom: Symptom): AlertSeverity {
  return symptom === 'injury' ? 'urgent' : 'warning';
}
