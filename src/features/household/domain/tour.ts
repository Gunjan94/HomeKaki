import type { Tone } from '@/core/theme/tokens';
import type { IconName } from '@/core/ui/icons';

/** A6 — helper onboarding tour. Text comes from i18n (`household:tour.<key>.*`). */
export interface TourStep {
  readonly key: string;
  readonly icon: IconName;
  readonly tone: Tone;
}

export const HELPER_TOUR: readonly TourStep[] = [
  { key: 'welcome', icon: 'home', tone: 'coral' },
  { key: 'today', icon: 'check-circle', tone: 'teal' },
  { key: 'help', icon: 'ask', tone: 'plum' },
  { key: 'shopping', icon: 'cart', tone: 'amber' },
  { key: 'language', icon: 'speak', tone: 'sky' },
  { key: 'rest', icon: 'rest', tone: 'success' },
  { key: 'notes', icon: 'lock', tone: 'sand' },
];

export function nextStep(index: number, total = HELPER_TOUR.length): number | null {
  return index + 1 < total ? index + 1 : null;
}

export function prevStep(index: number): number | null {
  return index > 0 ? index - 1 : null;
}
