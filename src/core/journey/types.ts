import type { Tone } from '@/core/theme/tokens';
import type { IconName } from '@/core/ui/icons/paths';

export interface JourneyStep {
  /** Member id the app is switched to for this step (DEMO_IDS.*). */
  readonly persona: string;
  /** Route opened for this step, e.g. "/", "/home", "/tasks/abc". */
  readonly route: string;
  /** i18n key in the common namespace, e.g. "journey.sitiMorning.s1". */
  readonly narrationKey: string;
  /** A <JourneyTarget id> on that screen gets the pulsing ring; tapping it advances. */
  readonly targetId?: string;
  /** Runs after the persona switch and before navigation (seed state for the step). */
  readonly setup?: () => void;
}

export interface Journey {
  readonly id: string;
  /** i18n key in the common namespace. */
  readonly titleKey: string;
  /** Member ids shown on the picker card, lead persona first. */
  readonly personas: readonly string[];
  readonly minutes: number;
  readonly icon?: IconName;
  readonly tone?: Tone;
  readonly steps: readonly JourneyStep[];
}
