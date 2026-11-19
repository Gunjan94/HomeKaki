import { registerTaskCreator, registerTaskRemover } from '@/core/contracts/tasks';
import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import en from '../locales/en.json';
import { findAuthorizedPickup, normalizePhone, type Contact } from '../domain/profile';
import { SEED_CHILD_IDS } from '../seed';
import { REPORT_TO_PARENTS, useCareChild, type Actor } from '../store';

const owner: Actor = { id: DEMO_IDS.owner, role: 'owner' };
const family: Actor = { id: DEMO_IDS.family, role: 'family' };
const helper: Actor = { id: DEMO_IDS.helper, role: 'helper' };
const labels = { lang: 'en', kindLabel: (k: string) => k };
const { chloe } = SEED_CHILD_IDS;
const s = () => useCareChild.getState();

let removed: string[] = [];
let n = 0;

beforeAll(() => initI18n('en'));
beforeEach(() => {
  setClock(() => new Date(2026, 10, 19, 13, 40));
  resetAllStores();
  removed = [];
  n = 0;
  registerTaskCreator(() => `task_${++n}`);
  registerTaskRemover((id) => {
    removed.push(id);
    return true;
  });
});
afterAll(() => {
  resetClock();
  registerTaskCreator(() => null);
  registerTaskRemover(() => false);
});

describe('#3 removing a timetable entry removes its task', () => {
  it('calls removeTask with the linked task id', () => {
    s().createMissingTasks(chloe, owner, labels);
    const [entryId, taskId] = Object.entries(s().timetableTaskIds)[0];
    expect(s().removeTimetableEntry(entryId, owner).ok).toBe(true);
    expect(removed).toEqual([taskId]);
    expect(s().timetableTaskIds[entryId]).toBeUndefined();
    expect(s().removeTimetableEntry('nope', owner)).toEqual({ ok: false, issues: ['notFound'] });
  });
});

describe('#4 removing a child clears its entry → task ids and removes the tasks', () => {
  it('drops only that child’s links', () => {
    s().createMissingTasks(chloe, owner, labels);
    s().createMissingTasks(SEED_CHILD_IDS.lucas, owner, labels);
    const chloeEntries = s().timetable.filter((e) => e.childId === chloe).map((e) => e.id);
    const chloeTasks = chloeEntries.map((id) => s().timetableTaskIds[id]).filter(Boolean);
    const others = Object.keys(s().timetableTaskIds).filter((id) => !chloeEntries.includes(id));
    s().removeChild(chloe, owner);
    expect(Object.keys(s().timetableTaskIds).sort()).toEqual(others.sort());
    expect(removed.sort()).toEqual([...chloeTasks].sort());
    expect(s().removeChild('ghost', owner)).toEqual({ ok: false, issues: ['notFound'] });
  });
});

describe('#8 asking a parent / daily notes go through the permission matrix', () => {
  it('refuses family roles at the store, allows the helper', () => {
    expect(REPORT_TO_PARENTS).toBe('requests.create');
    expect(s().askParent('si_form', family)).toEqual({ ok: false, issues: ['forbidden'] });
    expect(s().askParent('si_form', owner)).toEqual({ ok: false, issues: ['forbidden'] });
    expect(s().sendDailyNote(chloe, { text: 'Hi', lang: 'en' }, family)).toEqual({ ok: false, issues: ['forbidden'] });
    expect(s().askParent('si_form', helper).ok).toBe(true);
    expect(s().sendDailyNote(chloe, { text: 'Hi', lang: 'en' }, helper).ok).toBe(true);
  });
});

describe('#12 pick-up phone numbers are compared in full', () => {
  const list: Contact[] = [{ name: 'Siti', relationship: 'Helper', phone: '8111 2222' }];
  it('normalises Singapore local and +65 forms to the same number', () => {
    expect(normalizePhone('8111 2222')).toBe('6581112222');
    expect(normalizePhone('+65 8111-2222')).toBe('6581112222');
    expect(normalizePhone('0065 8111 2222')).toBe('6581112222');
    expect(findAuthorizedPickup(list, '+6581112222')?.name).toBe('Siti');
  });
  it('rejects a different country code or a longer number with the same last 8 digits', () => {
    expect(findAuthorizedPickup(list, '+60 8111 2222')).toBeUndefined();
    expect(findAuthorizedPickup(list, '+1 555 8111 2222')).toBeUndefined();
    expect(findAuthorizedPickup(list, '981112222')).toBeUndefined();
  });
});

describe('#13 unknown ids return notFound', () => {
  it('removeMeal, removeRoutine, setSchoolItemDone, markAppointmentDone', () => {
    expect(s().removeMeal('nope', helper)).toEqual({ ok: false, issues: ['notFound'] });
    expect(s().removeRoutine('nope', owner)).toEqual({ ok: false, issues: ['notFound'] });
    expect(s().setSchoolItemDone('nope', helper)).toEqual({ ok: false, issues: ['notFound'] });
    expect(s().markAppointmentDone('nope', helper)).toEqual({ ok: false, issues: ['notFound'] });
    expect(s().removeMeal('meal_bf', helper).ok).toBe(true);
    expect(s().removeRoutine('rt_bath', owner).ok).toBe(true);
    expect(s().setSchoolItemDone('si_book', helper).ok).toBe(true);
    expect(s().markAppointmentDone('ap_vax', helper).ok).toBe(true);
  });
});

describe('#14 every validated field path has a label', () => {
  it('has fields.childId, fields.slot, fields.kind and fields.wet', () => {
    for (const key of ['childId', 'slot', 'kind', 'wet']) expect(en.fields).toHaveProperty(key, expect.any(String));
  });
});
