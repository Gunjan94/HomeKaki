import type { TodayItem } from '@/core/today/types';
import { DEFAULT_PREFS, planHelperNotifications, type PlanCopy, type PlanInput } from '../domain/notification-plan';

const at = (h: number, m = 0, day = 19) => new Date(2026, 10, day, h, m);
const item = (id: string, over: Partial<TodayItem> = {}): TodayItem => ({ id, source: 'tasks', icon: '🧹', title: id, status: 'todo', ...over });
const copy: PlanCopy = {
  digestTitle: (n) => `digest:${n}`,
  digestBody: (titles, more) => `${titles.join(',')}${more ? `+${more}` : ''}`,
  reminderTitle: (i) => `rem:${i.time} ${i.title}`,
  reminderBody: (lead) => `in ${lead}`,
};
const base = (over: Partial<PlanInput> = {}): PlanInput => ({
  items: [item('sweep', { time: '09:00' }), item('cook', { time: '12:00' }), item('laundry')],
  now: at(6, 45),
  quietHours: { start: '22:00', end: '06:30' },
  prefs: DEFAULT_PREFS,
  role: 'helper',
  isOff: () => false,
  copy,
  ...over,
});

describe('planHelperNotifications', () => {
  it('plans a digest and per-task reminders, sorted by time', () => {
    const plan = planHelperNotifications(base());
    expect(plan.map((p) => p.id)).toEqual(['hk-plan-digest-2026-11-19', 'hk-plan-rem-sweep', 'hk-plan-rem-cook']);
    expect(plan[0]).toMatchObject({ at: at(7), title: 'digest:3', body: 'sweep,cook,laundry' });
    expect(plan[1]).toMatchObject({ at: at(8, 50), title: 'rem:09:00 sweep', body: 'in 10' });
  });

  it('limits the digest body to three titles', () => {
    const items = ['a', 'b', 'c', 'd', 'e'].map((id) => item(id));
    const [digest] = planHelperNotifications(base({ items }));
    expect(digest.body).toBe('a,b,c+2');
  });

  it('skips done items and items whose reminder time has passed', () => {
    const plan = planHelperNotifications(base({
      now: at(10),
      items: [item('sweep', { time: '09:00' }), item('cook', { time: '12:00', status: 'done' }), item('iron', { time: '15:00' })],
    }));
    expect(plan.map((p) => p.id)).toEqual(['hk-plan-rem-iron']);
  });

  it('never pings inside quiet hours: reminders are dropped, the digest moves to quiet-hours end', () => {
    const plan = planHelperNotifications(base({
      now: at(5),
      prefs: { ...DEFAULT_PREFS, digestTime: '06:00' },
      items: [item('early', { time: '06:20' }), item('late', { time: '22:30' }), item('ok', { time: '07:00' })],
    }));
    expect(plan.map((p) => [p.id, p.at.getHours(), p.at.getMinutes()])).toEqual([
      ['hk-plan-digest-2026-11-19', 6, 30],
      ['hk-plan-rem-ok', 6, 50],
    ]);
  });

  it('is silent on the helper’s rest day', () => {
    expect(planHelperNotifications(base({ isOff: (k) => k === '2026-11-19' }))).toEqual([]);
  });

  it('only plans for the helper with notifications enabled', () => {
    expect(planHelperNotifications(base({ role: 'owner' }))).toEqual([]);
    expect(planHelperNotifications(base({ prefs: { ...DEFAULT_PREFS, enabled: false } }))).toEqual([]);
  });

  it('respects digest and reminder toggles and the lead time', () => {
    const noDigest = planHelperNotifications(base({ prefs: { ...DEFAULT_PREFS, dailyDigest: false, reminderLeadMin: 30 } }));
    expect(noDigest.map((p) => p.id)).toEqual(['hk-plan-rem-sweep', 'hk-plan-rem-cook']);
    expect(noDigest[0].at).toEqual(at(8, 30));
    const noReminders = planHelperNotifications(base({ prefs: { ...DEFAULT_PREFS, taskReminders: false } }));
    expect(noReminders.map((p) => p.id)).toEqual(['hk-plan-digest-2026-11-19']);
  });

  it('skips the digest when it has passed or there is nothing to do', () => {
    expect(planHelperNotifications(base({ now: at(8), items: [item('laundry')] }))).toEqual([]);
    expect(planHelperNotifications(base({ items: [] }))).toEqual([]);
  });

  it('links reminders to the item route', () => {
    const plan = planHelperNotifications(base({ items: [item('sweep', { time: '09:00', href: '/tasks/sweep' })], prefs: { ...DEFAULT_PREFS, dailyDigest: false } }));
    expect(plan[0].data).toEqual({ href: '/tasks/sweep' });
  });
});
