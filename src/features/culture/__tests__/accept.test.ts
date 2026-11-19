import { PACK_ITEMS } from '../data/packs';
import { acceptKey, planFestival, planStanding } from '../domain/accept';
import { findOccurrence } from '../domain/calendar';
import { resolveItems } from '../domain/packs';
import type { Translate } from '../domain/types';

const t: Translate = (key) => `t:${key}`;
const ctx = (today: string, accepted: Record<string, { ids: string[] }> = {}) => ({ today, memberId: 'm_meiling', lang: 'en', t, accepted });

describe('planFestival', () => {
  const deepavali = findOccurrence('deepavali-2027-10-28')!;
  const hindu = resolveItems(PACK_ITEMS.indianHindu, {});

  it('turns task items into dated tasks and shopping items into list entries', () => {
    const plan = planFestival(deepavali, hindu, ctx('2027-10-01'));
    expect(plan.tasks.map((p) => [p.key, p.draft.repeat])).toEqual([
      ['ih-deepavali-clean@deepavali-2027-10-28', { kind: 'once', dateKey: '2027-10-23' }],
      ['ih-kolam@deepavali-2027-10-28', { kind: 'once', dateKey: '2027-10-27' }],
      ['ih-lamps-lit@deepavali-2027-10-28', { kind: 'once', dateKey: '2027-10-28' }],
    ]);
    expect(plan.tasks[0].draft).toMatchObject({
      title: 't:items.ih-deepavali-clean.title', lang: 'en', icon: '🧹', source: 'culture', createdBy: 'm_meiling',
      templateId: 'culture:ih-deepavali-clean',
      steps: ['t:items.ih-deepavali-clean.steps.1', 't:items.ih-deepavali-clean.steps.2', 't:items.ih-deepavali-clean.steps.3'],
    });
    expect(plan.tasks[1].draft.time).toBe('17:00');
    expect(plan.shopping.map((s) => s.request)).toEqual([
      { name: 't:items.ih-oil-lamps.title', lang: 'en', quantity: 't:items.ih-oil-lamps.quantity', category: 'household', requestedBy: 'm_meiling', source: 'culture' },
      { name: 't:items.ih-sweets.title', lang: 'en', category: 'dryGoods', requestedBy: 'm_meiling', source: 'culture' },
    ]);
  });

  it('never schedules prep in the past', () => {
    const plan = planFestival(deepavali, hindu, ctx('2027-10-26'));
    expect(plan.tasks[0].draft.repeat).toEqual({ kind: 'once', dateKey: '2027-10-26' });
  });

  it('returns nothing once the festival is over', () => {
    expect(planFestival(deepavali, hindu, ctx('2027-10-29'))).toEqual({ tasks: [], shopping: [] });
  });

  it('skips disabled items and items already accepted', () => {
    const items = resolveItems(PACK_ITEMS.indianHindu, { 'ih-kolam': { enabled: false } });
    const plan = planFestival(deepavali, items, ctx('2027-10-01', { [acceptKey('ih-sweets', deepavali.id)]: { ids: ['x'] } }));
    expect(plan.tasks.map((p) => p.key)).not.toContain('ih-kolam@deepavali-2027-10-28');
    expect(plan.shopping.map((p) => p.key)).toEqual(['ih-oil-lamps@deepavali-2027-10-28']);
  });

  it('uses edited titles (with their language) and lead times', () => {
    const items = resolveItems(PACK_ITEMS.indianHindu, {
      'ih-deepavali-clean': { title: { text: 'Bersihkan rumah', lang: 'id' }, daysBefore: 10 },
    });
    const [first] = planFestival(deepavali, items, ctx('2027-10-01')).tasks;
    expect(first.draft).toMatchObject({ title: 'Bersihkan rumah', lang: 'id', repeat: { kind: 'once', dateKey: '2027-10-18' } });
  });

  it('creates one task per remaining day for items during a period (Ramadan sahur)', () => {
    const ramadan = findOccurrence('ramadan-2027-02-08')!;
    const items = resolveItems(PACK_ITEMS.malayMuslim, {});
    const plan = planFestival(ramadan, items, ctx('2027-03-07'));
    const sahur = plan.tasks.filter((p) => p.key === 'mm-sahur@ramadan-2027-02-08');
    expect(sahur.map((p) => p.draft.repeat)).toEqual([
      { kind: 'once', dateKey: '2027-03-07' }, { kind: 'once', dateKey: '2027-03-08' }, { kind: 'once', dateKey: '2027-03-09' },
    ]);
    expect(sahur[0].draft.time).toBe('04:30');
    expect(plan.tasks.some((p) => p.key.startsWith('mm-raya-clean'))).toBe(false);
  });

  it('ignores items from other festivals', () => {
    const xmas = findOccurrence('christmas-2026-12-25')!;
    expect(planFestival(xmas, hindu, ctx('2026-11-19'))).toEqual({ tasks: [], shopping: [] });
  });
});

describe('planStanding', () => {
  it('creates a weekly task for standing items', () => {
    const [room] = resolveItems(PACK_ITEMS.malayMuslim.filter((i) => i.id === 'mm-prayer-room'), {});
    const plan = planStanding(room, ctx('2026-11-19'));
    expect(plan?.key).toBe('mm-prayer-room@standing');
    expect(plan?.draft).toMatchObject({ repeat: { kind: 'weekly', daysOfWeek: [5] }, source: 'culture', icon: '🕌' });
  });

  it('returns null for non-repeating, disabled or already-accepted items', () => {
    const items = resolveItems(PACK_ITEMS.malayMuslim, { 'mm-prayer-room': { enabled: false } });
    expect(planStanding(items.find((i) => i.id === 'mm-sahur')!, ctx('2026-11-19'))).toBeNull();
    expect(planStanding(items.find((i) => i.id === 'mm-prayer-room')!, ctx('2026-11-19'))).toBeNull();
    const [room] = resolveItems(PACK_ITEMS.malayMuslim.filter((i) => i.id === 'mm-prayer-room'), {});
    expect(planStanding(room, ctx('2026-11-19', { 'mm-prayer-room@standing': { ids: ['t1'] } }))).toBeNull();
  });
});
