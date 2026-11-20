import { DEMO_IDS } from '@/core/demo/household-seed';
import type { Journey } from './types';

/** Phase 1 ships one sample; the full set of journeys is added in Phase 3. */
export const JOURNEYS: readonly Journey[] = [
  {
    id: 'sitiMorning',
    titleKey: 'journey.sitiMorning.title',
    personas: [DEMO_IDS.helper, DEMO_IDS.owner, DEMO_IDS.viewer],
    minutes: 1,
    icon: 'sun',
    tone: 'amber',
    steps: [
      { persona: DEMO_IDS.helper, route: '/', narrationKey: 'journey.sitiMorning.s1' },
      { persona: DEMO_IDS.owner, route: '/home', narrationKey: 'journey.sitiMorning.s2', targetId: 'home-progress' },
      { persona: DEMO_IDS.viewer, route: '/viewer', narrationKey: 'journey.sitiMorning.s3', targetId: 'viewer-call' },
    ],
  },
];

export function findJourney(id: string | null | undefined): Journey | undefined {
  return JOURNEYS.find((j) => j.id === id);
}
