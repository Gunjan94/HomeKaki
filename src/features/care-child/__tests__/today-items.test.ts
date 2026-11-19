import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n, i18n } from '@/core/i18n';
import { useCareChild } from '../store';
import { buildTodayItems } from '../today-items';

const t = (k: string, v?: Record<string, unknown>) => i18n.t(`careChild:${k}`, v ?? {});
const helper = { id: DEMO_IDS.helper, role: 'helper' as const };
const thursday = new Date(2026, 10, 19, 8, 0);

beforeAll(() => initI18n('en'));
beforeEach(() => {
  setClock(() => thursday);
  resetAllStores();
});
afterAll(() => resetClock());

const build = (actor: typeof helper | { id: string; role: 'viewer' } | null = helper) =>
  buildTodayItems(useCareChild.getState(), '2026-11-19', thursday, t, actor);

describe('buildTodayItems', () => {
  it('surfaces today\'s pick-ups, routines, lunchbox and appointment reminders', () => {
    const ids = build().map((i) => i.id);
    expect(ids).toEqual(expect.arrayContaining([
      'cc-tt-tt_bus', 'cc-tt-tt_pickup', 'cc-rt-rt_homework', 'cc-rt-rt_bed', 'cc-lb-meal_lunch', 'cc-ap-ap_vax', 'cc-ap-ap_dental',
    ]));
    expect(ids).not.toContain('cc-tt-tt_pe');
    expect(build().every((i) => i.source === 'careChild')).toBe(true);
    const pickup = build().find((i) => i.id === 'cc-tt-tt_pickup')!;
    expect(pickup).toMatchObject({ title: 'Pick up Chloe', time: '13:30', subtitle: 'Pick-up · School gate B' });
    expect(build().find((i) => i.id === 'cc-ap-ap_vax')?.subtitle).toBe('Tomorrow · Tampines Polyclinic');
  });

  it('completing a pick-up checks the child in and marks the item done', () => {
    build().find((i) => i.id === 'cc-tt-tt_pickup')!.onComplete!();
    expect(useCareChild.getState().checkins[0]).toMatchObject({ kind: 'pickedUp', entryId: 'tt_pickup' });
    const after = build().find((i) => i.id === 'cc-tt-tt_pickup')!;
    expect(after.status).toBe('done');
    expect(after.onComplete).toBeUndefined();
  });

  it('completing a routine, lunchbox or reminder marks it done for today', () => {
    for (const id of ['cc-rt-rt_bath', 'cc-lb-meal_lunch', 'cc-ap-ap_vax']) build().find((i) => i.id === id)!.onComplete!();
    const items = build();
    for (const id of ['cc-rt-rt_bath', 'cc-lb-meal_lunch', 'cc-ap-ap_vax']) expect(items.find((i) => i.id === id)?.status).toBe('done');
  });

  it('flags lunchboxes that contain an allergen as urgent', () => {
    useCareChild.getState().addMeal({ childId: 'ch_chloe', slot: 'lunchbox', daysOfWeek: [4], text: 'Satay chicken wrap', lang: 'en' }, helper);
    const lb = build().find((i) => i.subtitle?.includes('Satay'))!;
    expect(lb.urgent).toBe(true);
    expect(lb.subtitle).toContain('Allergy: Peanut');
  });

  it('gives viewers (read-only) no complete action', () => {
    expect(build({ id: DEMO_IDS.viewer, role: 'viewer' }).some((i) => i.onComplete)).toBe(false);
    expect(build(null).some((i) => i.onComplete)).toBe(false);
  });

  it('shows the time for an appointment that is today', () => {
    setClock(() => new Date(2026, 10, 20, 7, 0));
    const items = buildTodayItems(useCareChild.getState(), '2026-11-20', new Date(2026, 10, 20, 7, 0), t, helper);
    expect(items.find((i) => i.id === 'cc-ap-ap_vax')).toMatchObject({ time: '09:30', subtitle: 'Today · Tampines Polyclinic' });
  });
});
