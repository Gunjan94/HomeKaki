import { router } from 'expo-router';
import { create } from 'zustand';

import { resetAllStores } from '@/core/data/persisted-store';
import { useSession } from '@/core/session/session-store';
import { findJourney } from './journeys';
import type { Journey, JourneyStep } from './types';

interface JourneyState {
  readonly journeyId: string | null;
  readonly step: number;
  start: (id: string) => void;
  next: () => void;
  back: () => void;
  exit: () => void;
  /** Called by <JourneyTarget>: advances only if `targetId` is the current step's target. */
  tapTarget: (targetId: string) => void;
}

function applyStep(step: JourneyStep) {
  useSession.getState().switchMember(step.persona);
  step.setup?.();
  if (router.canDismiss()) router.dismissAll();
  router.replace(step.route as never);
}

/** Not persisted: a journey never survives an app restart. */
export const useJourney = create<JourneyState>()((set, get) => ({
  journeyId: null,
  step: 0,
  start: (id) => {
    const j = findJourney(id);
    if (!j || j.steps.length === 0) return;
    resetAllStores();
    set({ journeyId: id, step: 0 });
    applyStep(j.steps[0]);
  },
  next: () => {
    const j = findJourney(get().journeyId);
    if (!j) return;
    const i = get().step + 1;
    if (i >= j.steps.length) {
      get().exit();
      return;
    }
    set({ step: i });
    applyStep(j.steps[i]);
  },
  back: () => {
    const j = findJourney(get().journeyId);
    if (!j || get().step === 0) return;
    const i = get().step - 1;
    set({ step: i });
    applyStep(j.steps[i]);
  },
  exit: () => set({ journeyId: null, step: 0 }),
  tapTarget: (targetId) => {
    if (currentStep(get())?.targetId === targetId) get().next();
  },
}));

export function currentStep(s: Pick<JourneyState, 'journeyId' | 'step'>): JourneyStep | undefined {
  return findJourney(s.journeyId)?.steps[s.step];
}

export function useActiveJourney(): { journey: Journey; step: number; current: JourneyStep } | null {
  const journeyId = useJourney((s) => s.journeyId);
  const step = useJourney((s) => s.step);
  const journey = findJourney(journeyId);
  const current = journey?.steps[step];
  return journey && current ? { journey, step, current } : null;
}
