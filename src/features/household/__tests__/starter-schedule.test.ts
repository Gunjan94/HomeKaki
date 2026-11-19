import type { TaskDraft } from '@/core/contracts/tasks';
import { profileToStarterTasks, STARTER_KEYS, type StarterProfile } from '../domain/starter-schedule';

const base: StarterProfile = {
  homeType: 'hdb',
  cultures: [],
  care: { elderly: false, children: false, pets: false },
};
const ids = (drafts: readonly TaskDraft[]) => drafts.map((d) => d.templateId);

describe('profileToStarterTasks (A3)', () => {
  it('always includes the core household chores', () => {
    const drafts = profileToStarterTasks(base, { createdBy: 'm1' });
    expect(ids(drafts)).toEqual(
      expect.arrayContaining(['starter.sweepMop', 'starter.cookDinner', 'starter.dishes', 'starter.laundry', 'starter.rubbish', 'starter.bathrooms']),
    );
    expect(drafts.every((d) => d.source === 'starter' && d.createdBy === 'm1' && d.lang === 'en')).toBe(true);
  });

  it('adds care chores only for the care areas that are on', () => {
    const none = ids(profileToStarterTasks(base, { createdBy: 'm1' }));
    expect(none.some((id) => id?.startsWith('starter.elderly'))).toBe(false);
    const all = ids(profileToStarterTasks({ ...base, care: { elderly: true, children: true, pets: true } }, { createdBy: 'm1' }));
    expect(all).toEqual(expect.arrayContaining(['starter.elderlyMeds', 'starter.elderlyWalk', 'starter.childSchoolPrep', 'starter.childSnack', 'starter.petFeed', 'starter.petWalk']));
  });

  it('adds home-type specific chores', () => {
    expect(ids(profileToStarterTasks({ ...base, homeType: 'landed' }, { createdBy: 'm1' }))).toEqual(
      expect.arrayContaining(['starter.garden', 'starter.porch']),
    );
    expect(ids(profileToStarterTasks({ ...base, homeType: 'condo' }, { createdBy: 'm1' }))).not.toContain('starter.garden');
    expect(ids(profileToStarterTasks(base, { createdBy: 'm1' }))).toContain('starter.corridor');
  });

  it('skips the helper rest day for daily chores', () => {
    const drafts = profileToStarterTasks({ ...base, restDayOfWeek: 0 }, { createdBy: 'm1' });
    const sweep = drafts.find((d) => d.templateId === 'starter.sweepMop');
    expect(sweep?.repeat).toEqual({ kind: 'weekly', daysOfWeek: [1, 2, 3, 4, 5, 6] });
    const laundry = drafts.find((d) => d.templateId === 'starter.laundry');
    expect(laundry?.repeat).toEqual({ kind: 'weekly', daysOfWeek: [1, 4] });
  });

  it('moves weekly chores off the rest day', () => {
    const drafts = profileToStarterTasks({ ...base, restDayOfWeek: 6 }, { createdBy: 'm1' });
    const bathrooms = drafts.find((d) => d.templateId === 'starter.bathrooms');
    expect(bathrooms?.repeat).toEqual({ kind: 'weekly', daysOfWeek: [5] });
  });

  it('keeps daily repeat when there is no rest day and sorts by time', () => {
    const drafts = profileToStarterTasks(base, { createdBy: 'm1' });
    expect(drafts.find((d) => d.templateId === 'starter.cookDinner')?.repeat).toEqual({ kind: 'daily' });
    const times = drafts.map((d) => d.time ?? '99:99');
    expect([...times].sort()).toEqual(times);
  });

  it('uses the provided label function and language', () => {
    const drafts = profileToStarterTasks(base, { createdBy: 'm1', lang: 'zh-Hans', label: (k) => `T:${k}` });
    expect(drafts[0].title).toBe(`T:${drafts[0].templateId?.replace('starter.', '')}`);
    expect(drafts.every((d) => d.lang === 'zh-Hans')).toBe(true);
  });

  it('exposes every key with an English default title', () => {
    const drafts = profileToStarterTasks({ homeType: 'landed', cultures: ['chinese'], care: { elderly: true, children: true, pets: true } }, { createdBy: 'm1' });
    expect(drafts.length).toBe(STARTER_KEYS.length - 1);
    expect(drafts.every((d) => d.title.length > 0 && d.icon.length > 0)).toBe(true);
  });

  it('does not mutate the profile', () => {
    const profile = Object.freeze({ ...base, cultures: Object.freeze(['chinese'] as const), care: Object.freeze({ ...base.care }) });
    expect(() => profileToStarterTasks(profile, { createdBy: 'm1' })).not.toThrow();
  });
});
