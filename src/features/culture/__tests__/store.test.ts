import { registerShoppingAdder } from '@/core/contracts/shopping';
import { registerTaskCreator, type TaskDraft } from '@/core/contracts/tasks';
import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';

import { useCultureStore } from '../store';

const t = (key: string) => key;
const by = { memberId: 'm_meiling', lang: 'en', t };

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
    registerShoppingAdder(() => null);
  });

  it('seeds by following household cultures with a demo edit', () => {
    const s = useCultureStore.getState();
    expect(s.enabledPacks).toBeNull();
    expect(s.overrides['cn-reunion-dinner']?.title?.lang).toBe('en');
  });

  it('switches packs on and off', () => {
    useCultureStore.getState().setPackEnabled('christian', true, ['chinese']);
    expect(useCultureStore.getState().enabledPacks).toEqual(['chinese', 'christian']);
    useCultureStore.getState().setPackEnabled('chinese', false, ['chinese']);
    expect(useCultureStore.getState().enabledPacks).toEqual(['christian']);
  });

  it('toggles, edits and resets items; ignores unknown ids', () => {
    const s = useCultureStore.getState();
    s.setItemEnabled('cn-altar', false);
    s.setItemEnabled('nope', false);
    expect(useCultureStore.getState().overrides['cn-altar']).toEqual({ enabled: false });
    expect(useCultureStore.getState().overrides.nope).toBeUndefined();
    expect(s.editItem('cn-altar', { title: 'Altar', daysBefore: '1' }, 'en').ok).toBe(true);
    expect(useCultureStore.getState().overrides['cn-altar']).toEqual({ enabled: false, title: { text: 'Altar', lang: 'en' }, daysBefore: 1 });
    const bad = s.editItem('cn-altar', { title: 'Altar', daysBefore: '99' }, 'en');
    expect(bad.ok).toBe(false);
    expect(useCultureStore.getState().overrides['cn-altar']?.daysBefore).toBe(1);
    s.resetItem('cn-altar');
    expect(useCultureStore.getState().overrides['cn-altar']).toBeUndefined();
  });

  it('accepts a festival into tasks and shopping exactly once', () => {
    const first = useCultureStore.getState().acceptFestival('dongzhi-2026-12-22', by);
    expect(first).toEqual({ tasks: 1, shopping: 1, failed: 0 });
    expect(drafts[0]).toMatchObject({ title: 'items.cn-tangyuan.title', repeat: { kind: 'once', dateKey: '2026-12-22' }, source: 'culture' });
    expect(useCultureStore.getState().accepted['cn-tangyuan@dongzhi-2026-12-22']?.ids).toEqual(['task_1']);
    expect(useCultureStore.getState().acceptFestival('dongzhi-2026-12-22', by)).toEqual({ tasks: 0, shopping: 0, failed: 0 });
    expect(useCultureStore.getState().acceptFestival('missing', by)).toEqual({ tasks: 0, shopping: 0, failed: 0 });
  });

  it('does not record items the other feature failed to create', () => {
    registerTaskCreator(() => null);
    const res = useCultureStore.getState().acceptFestival('dongzhi-2026-12-22', by);
    expect(res).toEqual({ tasks: 0, shopping: 1, failed: 1 });
    expect(useCultureStore.getState().accepted['cn-tangyuan@dongzhi-2026-12-22']).toBeUndefined();
  });

  it('adds a standing weekly task once', () => {
    expect(useCultureStore.getState().acceptStanding('mm-prayer-room', by)).toBe(true);
    expect(drafts[0].repeat).toEqual({ kind: 'weekly', daysOfWeek: [5] });
    expect(useCultureStore.getState().acceptStanding('mm-prayer-room', by)).toBe(false);
    expect(useCultureStore.getState().acceptStanding('unknown', by)).toBe(false);
  });
});
