import type { AlertSeverity } from '@/core/alerts/store';
import type { Face, IncidentKind, WellbeingCheck } from './types';

/** Tint for each answer: poor, okay, good. */
export const FACE_TONES: Readonly<Record<Face, 'danger' | 'warning' | 'success'>> = { 1: 'danger', 2: 'warning', 3: 'success' };

export function incidentSeverity(kind: IncidentKind): AlertSeverity {
  return kind === 'fall' ? 'urgent' : 'warning';
}

/** One check per person per day: later taps fill in or overwrite fields of the same day. */
export function upsertCheck(list: readonly WellbeingCheck[], check: WellbeingCheck): WellbeingCheck[] {
  const idx = list.findIndex((c) => c.elderlyId === check.elderlyId && c.dateKey === check.dateKey);
  if (idx < 0) return [...list, check];
  const defined = Object.fromEntries(Object.entries(check).filter(([, v]) => v !== undefined));
  return list.map((c, i) => (i === idx ? { ...c, ...defined, id: c.id } : c));
}
