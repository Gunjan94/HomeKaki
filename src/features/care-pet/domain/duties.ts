import type { IconName } from '@/core/ui/icons/paths';
import { daysBetween } from './dates';
import type { PetType } from './schemas';

export type CareDuty = 'walk' | 'litter' | 'cageClean' | 'tankClean' | 'waterChange';

export interface DutyPlan {
  readonly duty: CareDuty;
  readonly icon: IconName;
  /** Daily slots ("HH:mm"); empty = once, any time on a due day. */
  readonly times: readonly string[];
  /** 1 = every day, 7 = weekly… counted from the last time it was done. */
  readonly everyDays: number;
}

const PLANS: Readonly<Record<PetType, readonly DutyPlan[]>> = {
  dog: [{ duty: 'walk', icon: 'walk', times: ['07:30', '18:30'], everyDays: 1 }],
  cat: [{ duty: 'litter', icon: 'sparkle', times: [], everyDays: 1 }],
  bird: [
    { duty: 'waterChange', icon: 'drop', times: [], everyDays: 1 },
    { duty: 'cageClean', icon: 'sparkle', times: [], everyDays: 7 },
  ],
  fish: [{ duty: 'tankClean', icon: 'drop', times: [], everyDays: 7 }],
  hamster: [{ duty: 'cageClean', icon: 'sparkle', times: [], everyDays: 7 }],
  rabbit: [{ duty: 'cageClean', icon: 'sparkle', times: [], everyDays: 3 }],
  other: [],
};

/** MP3 — the routine care duties a helper logs, derived from the pet type. */
export function dutiesForPetType(type: PetType): readonly DutyPlan[] {
  return PLANS[type];
}

export const ANY_SLOT = 'any';

export function dutySlots(plan: DutyPlan): readonly string[] {
  return plan.times.length > 0 ? plan.times : [ANY_SLOT];
}

/**
 * Is a duty due on `today`? Daily duties always are. Interval duties are due when never done,
 * or when `everyDays` have passed since the last log (and stay due today once logged today).
 */
export function isDutyDue(plan: DutyPlan, today: string, lastDoneBeforeToday?: string): boolean {
  if (plan.everyDays <= 1 || !lastDoneBeforeToday) return true;
  return daysBetween(lastDoneBeforeToday, today) >= plan.everyDays;
}
