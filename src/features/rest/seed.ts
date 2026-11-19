import { now, toDateKey } from '@/core/data/clock';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { addDays, nextDayOfWeek } from './domain/dates';
import type { LeaveRecord, RestProposal, RestSettings } from './domain/types';

export interface RestData {
  readonly settings: RestSettings;
  readonly proposals: readonly RestProposal[];
  readonly leave: readonly LeaveRecord[];
}

/** Demo data relative to today: Sunday rest day, one approved swap, one pending swap, home leave ahead, a past MC. */
export function seedRest(): RestData {
  const at = now();
  const today = toDateKey(at);
  const iso = at.toISOString();
  const sun1 = nextDayOfWeek(today, 0);
  const sun2 = addDays(sun1, 7);
  const homeFrom = addDays(sun1, 22);
  return {
    settings: { pattern: { kind: 'full', dayOfWeek: 0 }, updatedBy: DEMO_IDS.owner, updatedAt: iso },
    proposals: [
      {
        id: 'rp_demo_swap', date: sun1, swapTo: addDays(sun1, -1), status: 'approved',
        note: { text: 'Adik saya datang ke Singapura hari Sabtu, boleh tukar?', lang: 'id' },
        proposedBy: DEMO_IDS.helper, createdAt: iso, decidedBy: DEMO_IDS.owner, decidedAt: iso,
      },
      {
        id: 'rp_demo_pending', date: sun2, swapTo: addDays(sun2, 3), status: 'pending',
        note: { text: 'Teman saya ulang tahun hari Rabu.', lang: 'id' },
        proposedBy: DEMO_IDS.helper, createdAt: iso,
      },
    ],
    leave: [
      {
        id: 'lv_demo_home', type: 'home', from: homeFrom, to: addDays(homeFrom, 13), status: 'approved',
        note: { text: 'Home leave to Semarang — flight booked.', lang: 'en' },
        createdBy: DEMO_IDS.owner, createdAt: iso, decidedBy: DEMO_IDS.owner, decidedAt: iso,
      },
      {
        id: 'lv_demo_mc', type: 'medical', from: addDays(today, -12), to: addDays(today, -12), status: 'approved',
        note: { text: 'Demam, ada surat dokter.', lang: 'id' },
        createdBy: DEMO_IDS.helper, createdAt: iso, decidedBy: DEMO_IDS.owner, decidedAt: iso,
      },
    ],
  };
}
