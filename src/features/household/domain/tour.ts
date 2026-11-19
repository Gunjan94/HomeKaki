/** A6 — helper onboarding tour. Text comes from i18n (`household:tour.<key>.*`); pictures are emoji. */
export interface TourStep {
  readonly key: string;
  readonly picture: string;
}

export const HELPER_TOUR: readonly TourStep[] = [
  { key: 'welcome', picture: '👋🏠' },
  { key: 'today', picture: '📋✅' },
  { key: 'help', picture: '✋🙋' },
  { key: 'shopping', picture: '🛒🥬' },
  { key: 'language', picture: '🌏🔊' },
  { key: 'rest', picture: '🌙😴' },
  { key: 'notes', picture: '📝🔒' },
];

export function nextStep(index: number, total = HELPER_TOUR.length): number | null {
  return index + 1 < total ? index + 1 : null;
}

export function prevStep(index: number): number | null {
  return index > 0 ? index - 1 : null;
}
