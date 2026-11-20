import { act, renderHook } from '@testing-library/react-native';

import { useAlerts } from '@/core/alerts/store';
import { registerShoppingAdder } from '@/core/contracts/shopping';
import { registerTaskCreator, registerTaskRemover } from '@/core/contracts/tasks';
import { resetClock, setClock } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { findMissedDoses, scheduledDoses } from '../domain/doses';
import type { Medication } from '../domain/types';
import { DEMO_ELDERLY_ID } from '../seed';
import { useCareElderly } from '../store';
import { useTodayItems } from '../today';

const EL = DEMO_ELDERLY_ID;
const as = (who: keyof typeof DEMO_IDS) => useSession.getState().switchMember(DEMO_IDS[who]);
const s = () => useCareElderly.getState();
const alerts = () => useAlerts.getState().alerts;

let removed: string[] = [];

beforeAll(() => initI18n('en'));
beforeEach(() => {
  setClock(() => new Date(2026, 10, 19, 14, 0));
  resetAllStores();
  removed = [];
  registerShoppingAdder(() => 'shop1');
  registerTaskCreator(() => 'task_rt');
  registerTaskRemover((id) => {
    removed.push(id);
    return true;
  });
});
afterEach(() => registerTaskRemover(() => false));
afterAll(() => resetClock());

describe('#2/#11 a newly added medicine has no past doses', () => {
  const med = (over: Partial<Medication> = {}): Medication => ({
    id: 'm1', elderlyId: 'el1', name: 'X', lang: 'en', dose: '1', times: ['08:00'], food: 'any', unitsPerDose: 1,
    active: true, ...over,
  });

  it('domain: skips doses scheduled before startedAt, keeps legacy meds without it', () => {
    const startedAt = new Date(2026, 10, 19, 18).toISOString();
    expect(scheduledDoses([med({ startedAt })], '2026-11-19')).toEqual([]);
    expect(scheduledDoses([med({ startedAt })], '2026-11-20')).toHaveLength(1);
    expect(scheduledDoses([med({ startedAt, times: ['08:00', '20:00'] })], '2026-11-19').map((d) => d.time)).toEqual(['20:00']);
    expect(findMissedDoses([med({ startedAt })], [], new Date(2026, 10, 19, 18))).toHaveLength(0);
    expect(findMissedDoses([med({ startedAt })], [], new Date(2026, 10, 20, 9, 30))).toHaveLength(1);
    expect(findMissedDoses([med()], [], new Date(2026, 10, 19, 18))).toHaveLength(2);
  });

  it('store: adding a medicine at 18:00 with an 08:00 time raises no missed-dose alert', () => {
    setClock(() => new Date(2026, 10, 19, 18, 0));
    s().checkMissedDoses();
    const before = alerts().length;
    const res = s().addMedication(EL, { name: 'Vitamin D', lang: 'en', dose: '1', times: ['08:00'], food: 'any' });
    const id = res.ok ? res.value : '';
    expect(s().medications.find((m) => m.id === id)?.startedAt).toBe(new Date(2026, 10, 19, 18).toISOString());
    expect(s().checkMissedDoses()).toBe(0);
    expect(alerts()).toHaveLength(before);
    setClock(() => new Date(2026, 10, 20, 9, 30));
    s().checkMissedDoses();
    expect(alerts().some((a) => a.title.includes('Vitamin D'))).toBe(true);
  });
});

describe('#3 removing a routine removes its task', () => {
  it('calls removeTask with the stored taskId', () => {
    const res = s().addRoutine(EL, { kind: 'walk', lang: 'en' });
    const id = res.ok ? res.value : '';
    expect(s().removeRoutine(id).ok).toBe(true);
    expect(removed).toEqual(['task_rt']);
  });

  it('does not call removeTask for routines without a task, and 404s unknown ids', () => {
    registerTaskCreator(() => null);
    const res = s().addRoutine(EL, { kind: 'walk', lang: 'en' });
    s().removeRoutine(res.ok ? res.value : '');
    expect(removed).toEqual([]);
    expect(s().removeRoutine('nope')).toEqual({ ok: false, error: 'errors.notFound' });
  });
});

describe('#5 undo restores exactly what was taken', () => {
  it('stock 1, 2 per dose → give → 0 → undo → 1', () => {
    const res = s().addMedication(EL, { name: 'Big pill', lang: 'en', dose: '2', times: ['20:00'], food: 'any', stock: 1, unitsPerDose: 2 });
    const id = res.ok ? res.value : '';
    const dose = s().markGiven(id, '2026-11-19', '20:00');
    expect(s().medications.find((m) => m.id === id)?.stock).toBe(0);
    expect(s().undoGiven(dose.ok ? dose.value : '').ok).toBe(true);
    expect(s().medications.find((m) => m.id === id)?.stock).toBe(1);
  });
});

describe('#9 needs help now is gated by care.emergency', () => {
  it('refuses a viewer for someone else, lets the person ask for herself, and allows helper / family', () => {
    const other = s().saveProfile({ name: 'Ah Gong', lang: 'en' });
    const otherId = other.ok ? other.value : '';
    as('viewer');
    expect(s().needsHelpNow(otherId)).toEqual({ ok: false, error: 'errors.denied' });
    expect(alerts()).toHaveLength(0);
    expect(s().needsHelpNow(EL).ok).toBe(true);
    expect(alerts()[0]).toMatchObject({ severity: 'urgent', title: 'Ah Ma needs help now' });
    as('family');
    expect(s().needsHelpNow(EL).ok).toBe(true);
    as('helper');
    expect(s().needsHelpNow(EL).ok).toBe(true);
  });
});

describe('#13 unknown ids return notFound', () => {
  it('stopMedication, removeAppointment, toggleChecklist, markAttended', () => {
    expect(s().stopMedication('nope')).toEqual({ ok: false, error: 'errors.notFound' });
    expect(s().removeAppointment('nope')).toEqual({ ok: false, error: 'errors.notFound' });
    expect(s().toggleChecklist('nope', 'bring-nric')).toEqual({ ok: false, error: 'errors.notFound' });
    expect(s().markAttended('nope')).toEqual({ ok: false, error: 'errors.notFound' });
    expect(s().toggleChecklist('appt_seed_1', 'nope')).toEqual({ ok: false, error: 'errors.notFound' });
  });
});

describe('#6 Today subscribes only to the slices it reads', () => {
  it('keeps the same items when an unrelated slice (meals) changes', async () => {
    as('helper');
    const { result } = await renderHook(() => useTodayItems());
    const first = result.current;
    await act(() => {
      s().logMeal(EL, { kind: 'meal', text: 'Porridge', lang: 'en' });
    });
    expect(result.current).toBe(first);
  });
});

describe('#3 removing a profile removes its routine tasks', () => {
  it('calls removeTask for each routine task of that person', () => {
    s().addRoutine(EL, { kind: 'walk', lang: 'en' });
    s().removeProfile(EL);
    expect(removed).toEqual(['task_rt']);
  });
});
