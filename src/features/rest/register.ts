import { registerRestChecker } from '@/core/contracts/rest';
import { useSession } from '@/core/session/session-store';
import { resolveRestStatus } from './domain/schedule';
import { toRestState, useRest } from './store';

/** Called once at app start. Register this feature's contract implementations here. */
export function register(): void {
  registerRestChecker((dateKey) =>
    resolveRestStatus(dateKey, toRestState(useRest.getState(), useSession.getState().household?.restDayOfWeek)),
  );
}
