import { useSession } from '@/core/session/session-store';

/**
 * Cross-feature contract: is a given date a rest day / leave day for the helper?
 * Default = the household's weekly rest day. The rest feature registers a richer check
 * (approved swaps, half days, leave).
 */
export type RestStatus = 'work' | 'restFull' | 'restHalfAm' | 'restHalfPm' | 'leave';
type Checker = (dateKey: string) => RestStatus;

export function weeklyRestStatus(dateKey: string, restDayOfWeek: number | undefined): RestStatus {
  if (restDayOfWeek === undefined) return 'work';
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d).getDay() === restDayOfWeek ? 'restFull' : 'work';
}

let checker: Checker = (dateKey) => weeklyRestStatus(dateKey, useSession.getState().household?.restDayOfWeek);

export function registerRestChecker(fn: Checker): void {
  checker = fn;
}

export function helperRestStatus(dateKey: string): RestStatus {
  return checker(dateKey);
}

export function isHelperOff(dateKey: string): boolean {
  const s = checker(dateKey);
  return s === 'restFull' || s === 'leave';
}
