import { registerShoppingAdder } from '@/core/contracts/shopping';
import { registerTaskCreator, registerTaskRemover, type TaskDraft } from '@/core/contracts/tasks';
import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';

import { useCultureStore, type AcceptBy, type Actor } from '../store';

const t = (key: string) => key;
const owner: Actor = { id: DEMO_IDS.owner, role: 'owner' };
const co: Actor = { id: DEMO_IDS.coEmployer, role: 'coEmployer' };
const helper: Actor = { id: DEMO_IDS.helper, role: 'helper' };
const viewer: Actor = { id: DEMO_IDS.viewer, role: 'viewer' };
const by: AcceptBy = { memberId: owner.id, role: owner.role, lang: 'en', t };
const store = () => useCultureStore.getState();

describe('culture store', () => {
  let drafts: TaskDraft[];
  beforeEach(() => {
    resetAllStores();
    drafts = [];
    setClock(() => new Date(2026, 11, 20, 9, 0));
    registerTaskCreator((d) => {
      drafts.push(d);
      return `task_${drafts.length}`;
    });
    registerShoppingAdder((r) => `shop_${r.name}`);
  });
  afterAll(() => {
    resetClock();
    registerTaskCreator(() => null);
    registerTaskRemover(() => false);
    registerShoppingAdder(() => null);
  });

  it('seeds by following household cultures with a demo edit', () => {
    const s = store();
    expect(s.enabledPacks).toBeNull();
    expect(s.overrides['cn-reunion-dinner']?.title?.lang).toBe('en');
  });

  it('switches packs on and off', () => {
    expect(store().setPackEnabled('christian', true, ['chinese'], owner)).toBe(true);
    expect(store().enabledPacks).toEqual(['chinese', 'christian']);
    expect(store().setPackEnabled('chinese', false, ['chinese'], co)).toBe(true);
    expect(store().enabledPacks).toEqual(['christian']);
  });

  it('toggles, edits and resets items; ignores unknown ids', () => {
    const s = store();
    expect(s.setItemEnabled('cn-altar', false, owner)).toBe(true);
    expect(s.setItemEnabled('nope', false, owner)).toBe(false);
    expect(store().overrides['cn-altar']).toEqual({ enabled: false });
    expect(store().overrides.nope).toBeUndefined();
    expect(s.editItem('cn-altar', { title: 'Altar', daysBefore: '1' }, 'en', owner)).toMatchObject({ ok: true });
    expect(store().overrides['cn-altar']).toEqual({ enabled: false, title: { text: 'Altar', lang: 'en' }, daysBefore: 1 });
    const bad = s.editItem('cn-altar', { title: 'Altar', daysBefore: '99' }, 'en', owner);
    expect(bad).toMatchObject({ ok: false });
    expect(store().overrides['cn-altar']?.daysBefore).toBe(1);
    expect(s.resetItem('cn-altar', owner)).toBe(true);
    expect(store().overrides['cn-altar']).toBeUndefined();
  });

  it('refuses every change from the helper and the viewer (rule 5)', () => {
    for (const a of [helper, viewer]) {
      const before = store();
      expect(store().setPackEnabled('christian', true, ['chinese'], a)).toBe(false);
      expect(store().setItemEnabled('cn-altar', false, a)).toBe(false);
      expect(store().editItem('cn-altar', { title: 'Altar', daysBefore: '1' }, 'en', a)).toBe('forbidden');
      expect(store().resetItem('cn-reunion-dinner', a)).toBe(false);
      expect(store().acceptFestival('dongzhi-2026-12-22', { ...by, memberId: a.id, role: a.role })).toBe('forbidden');
      expect(store().acceptStanding('mm-prayer-room', { ...by, memberId: a.id, role: a.role })).toBe(false);
      expect(store().enabledPacks).toBe(before.enabledPacks);
      expect(store().overrides).toBe(before.overrides);
      expect(store().accepted).toBe(before.accepted);
    }
    expect(drafts).toHaveLength(0);
  });

  it('accepts a festival into tasks and shopping exactly once', () => {
    const first = store().acceptFestival('dongzhi-2026-12-22', by);
    expect(first).toEqual({ tasks: 1, shopping: 1, failed: 0 });
    expect(drafts[0]).toMatchObject({ title: 'items.cn-tangyuan.title', repeat: { kind: 'once', dateKey: '2026-12-22' }, source: 'culture' });
    expect(store().accepted['cn-tangyuan@dongzhi-2026-12-22']?.ids).toEqual(['task_1']);
    expect(store().acceptFestival('dongzhi-2026-12-22', by)).toEqual({ tasks: 0, shopping: 0, failed: 0 });
    expect(store().acceptFestival('missing', by)).toEqual({ tasks: 0, shopping: 0, failed: 0 });
  });

  it('does not record items the other feature failed to create', () => {
    registerTaskCreator(() => null);
    const res = store().acceptFestival('dongzhi-2026-12-22', by);
    expect(res).toEqual({ tasks: 0, shopping: 1, failed: 1 });
    expect(store().accepted['cn-tangyuan@dongzhi-2026-12-22']).toBeUndefined();
  });

  it('rolls back a partly created multi-day item so a retry does not duplicate it', () => {
    const live = new Map<string, TaskDraft>();
    let calls = 0;
    let failOn: number | null = 5;
    registerTaskCreator((d) => {
      calls += 1;
      if (calls === failOn) return null;
      const id = `task_${calls}`;
      live.set(id, d);
      return id;
    });
    registerTaskRemover((id) => live.delete(id));
    const sahur = () => [...live.values()].filter((d) => d.templateId === 'culture:mm-sahur');
    const ramadan = 'ramadan-2027-02-08';

    const first = store().acceptFestival(ramadan, by);
    expect(first).toMatchObject({ failed: 1 });
    expect(sahur()).toHaveLength(0);
    expect(first).toMatchObject({ tasks: live.size });
    expect(store().accepted[`mm-sahur@${ramadan}`]).toBeUndefined();
    expect(store().accepted[`mm-iftar@${ramadan}`]?.ids).toHaveLength(30);

    failOn = null;
    expect(store().acceptFestival(ramadan, by)).toEqual({ tasks: 30, shopping: 0, failed: 0 });
    expect(sahur()).toHaveLength(30);
    expect(new Set(sahur().map((d) => (d.repeat.kind === 'once' ? d.repeat.dateKey : ''))).size).toBe(30);
  });

  it('adds a standing weekly task once', () => {
    expect(store().acceptStanding('mm-prayer-room', by)).toBe(true);
    expect(drafts[0].repeat).toEqual({ kind: 'weekly', daysOfWeek: [5] });
    expect(store().acceptStanding('mm-prayer-room', by)).toBe(false);
    expect(store().acceptStanding('unknown', by)).toBe(false);
  });
});
