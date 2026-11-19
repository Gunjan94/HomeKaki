import { act, renderHook } from '@testing-library/react-native';

import { useAlerts } from '@/core/alerts/store';
import { registerShoppingAdder, type ShoppingRequest } from '@/core/contracts/shopping';
import { resetClock, setClock, todayKey } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { seedPetData, DEMO_PET_IDS } from '../seed';
import { usePetStore, type Actor } from '../store';
import { asTranslate, buildTodayItems, useTodayItems } from '../today';

const fakeT = (key: string, opts?: Record<string, unknown>) => (opts ? `${key}:${JSON.stringify(opts)}` : key);
const NOW = new Date(2026, 10, 19, 9, 0, 0);
const st = () => usePetStore.getState();
const owner: Actor = { id: DEMO_IDS.owner, role: 'owner' };
const helper: Actor = { id: DEMO_IDS.helper, role: 'helper' };
const viewerActor: Actor = { id: DEMO_IDS.viewer, role: 'viewer' };
const idOf = (r: { ok: boolean; value?: string }) => (r.ok && r.value ? r.value : '');

beforeAll(() => initI18n('en'));
beforeEach(() => {
  setClock(() => NOW);
  resetAllStores();
});
afterEach(() => {
  resetClock();
  registerShoppingAdder(() => null);
});

describe('demo seed', () => {
  it('is relative to now() and uses the demo household helper', () => {
    const seed = seedPetData();
    expect(seed.pets.map((p) => p.id)).toEqual([DEMO_PET_IDS.dog, DEMO_PET_IDS.fish]);
    expect(seed.grooming.find((g) => g.kind === 'bath')?.lastDone).toBe('2026-11-05');
    expect(seed.healthNotes[0].byMemberId).toBe(DEMO_IDS.helper);
    expect(seed.medications.find((m) => m.kind === 'licence')?.nextDue).toBe('2026-11-29');
  });

  it('always gives Today content', () => {
    const items = buildTodayItems(st(), todayKey(), fakeT, { actor: helper, actions: st() });
    expect(items.length).toBeGreaterThanOrEqual(5);
    expect(items.every((i) => i.source === 'carePet')).toBe(true);
  });
});

describe('pet store actions', () => {
  it('adds, updates and removes a pet with its schedules (immutably)', () => {
    const before = st().pets;
    const id = idOf(st().addPet({ name: 'Kopi', type: 'cat', allergies: [], lang: 'en' }, owner));
    expect(st().pets).not.toBe(before);
    expect(before).toHaveLength(2);
    st().updatePet(id, { name: 'Kopi O', type: 'cat', allergies: ['fish'], lang: 'en' }, owner);
    expect(st().pets.find((p) => p.id === id)?.name).toBe('Kopi O');
    st().addFeeding({ petId: id, time: '07:00', food: 'Wet food', portion: '1 can', lang: 'en' }, owner);
    st().removePet(id, owner);
    expect(st().pets.some((p) => p.id === id)).toBe(false);
    expect(st().feedings.some((f) => f.petId === id)).toBe(false);
    st().removePet(DEMO_PET_IDS.dog, owner);
    expect(st().medications).toEqual([]);
  });

  it('logs Fed once per scheduled feed per day', () => {
    st().logFed('pf_mochi_am', helper);
    st().logFed('pf_mochi_am', helper);
    st().logFed('nope', helper);
    expect(st().feedLogs).toHaveLength(1);
    expect(st().feedLogs[0]).toMatchObject({ scheduleId: 'pf_mochi_am', petId: DEMO_PET_IDS.dog, date: '2026-11-19', byMemberId: DEMO_IDS.helper });
    setClock(() => new Date(2026, 10, 20, 8));
    st().logFed('pf_mochi_am', helper);
    expect(st().feedLogs).toHaveLength(2);
  });

  it('sets and clears the food photo', () => {
    st().setFeedingPhoto('pf_mochi_am', 'file:///kibble.jpg', owner);
    expect(st().feedings.find((f) => f.id === 'pf_mochi_am')?.photoUri).toBe('file:///kibble.jpg');
    st().setFeedingPhoto('pf_mochi_am', undefined, owner);
    expect(st().feedings.find((f) => f.id === 'pf_mochi_am')?.photoUri).toBeUndefined();
    st().removeFeeding('pf_mochi_am', owner);
    expect(st().feedings.some((f) => f.id === 'pf_mochi_am')).toBe(false);
  });

  it('logs care duties once per slot and ignores unknown pets', () => {
    st().logCare(DEMO_PET_IDS.dog, 'walk', '07:30', helper);
    st().logCare(DEMO_PET_IDS.dog, 'walk', '07:30', helper);
    st().logCare(DEMO_PET_IDS.dog, 'walk', '18:30', helper);
    st().logCare('ghost', 'walk', '07:30', helper);
    expect(st().careLogs.filter((l) => l.duty === 'walk')).toHaveLength(2);
  });

  it('grooming, medication and appointment lifecycle', () => {
    st().markGroomed('pg_bath', helper);
    expect(st().grooming.find((g) => g.id === 'pg_bath')?.lastDone).toBe('2026-11-19');
    const gid = idOf(st().addGrooming({ petId: DEMO_PET_IDS.dog, kind: 'nails', everyWeeks: 4 }, owner));
    expect(st().grooming.find((g) => g.id === gid)?.createdOn).toBe('2026-11-19');
    st().removeGrooming(gid, owner);
    expect(st().grooming.some((g) => g.id === gid)).toBe(false);

    st().markMedicationDone('pm_licence', helper);
    expect(st().medications.find((m) => m.id === 'pm_licence')?.nextDue).toBe('2027-11-29');
    const mid = idOf(st().addMedication({ petId: DEMO_PET_IDS.dog, kind: 'medication', name: 'Antibiotic', everyDays: 0, nextDue: '2026-11-19', lang: 'en' }, owner));
    st().markMedicationDone(mid, helper);
    expect(st().medications.find((m) => m.id === mid)?.active).toBe(false);
    st().removeMedication(mid, owner);
    expect(st().medications.some((m) => m.id === mid)).toBe(false);

    const aid = idOf(st().addAppointment({ petId: DEMO_PET_IDS.dog, date: '2026-11-19', time: '15:00', clinic: 'Vet', reason: 'Limp', lang: 'en' }, owner));
    st().completeAppointment(aid, helper);
    expect(st().appointments.find((a) => a.id === aid)?.done).toBe(true);
    st().removeAppointment(aid, owner);
    expect(st().appointments.some((a) => a.id === aid)).toBe(false);
  });

  it('MP7: a health note alerts the family, injuries as urgent', () => {
    const id = idOf(st().addHealthNote(
      { petId: DEMO_PET_IDS.dog, symptom: 'injury', text: 'Kaki berdarah', lang: 'id' },
      helper,
      { title: 'Mochi: Luka', titleLang: 'id', body: 'Kaki berdarah' },
    ));
    const [alert] = useAlerts.getState().alerts;
    expect(alert).toMatchObject({ source: 'carePet', severity: 'urgent', title: 'Mochi: Luka', titleLang: 'id', fromMemberId: DEMO_IDS.helper });
    expect(st().healthNotes[0]).toMatchObject({ id, alertId: alert.id, symptom: 'injury' });
    st().addHealthNote({ petId: DEMO_PET_IDS.dog, symptom: 'vomiting', text: '', lang: 'id' }, helper, { title: 'x', titleLang: 'id' });
    expect(useAlerts.getState().alerts[0].severity).toBe('warning');
  });

  it('MP6: low supplies go to the shopping list as a pet item', () => {
    expect(st().reportLowSupply({ name: 'Kibble', lang: 'en' }, helper)).toEqual({ ok: false, error: 'unavailable' });
    const got: ShoppingRequest[] = [];
    registerShoppingAdder((r) => {
      got.push(r);
      return 'shop_1';
    });
    expect(st().reportLowSupply({ name: 'Salmon kibble', quantity: '2 kg', lang: 'en' }, helper)).toEqual({ ok: true, value: 'shop_1' });
    expect(got).toEqual([{ name: 'Salmon kibble', quantity: '2 kg', lang: 'en', category: 'pet', source: 'carePet', requestedBy: DEMO_IDS.helper }]);
  });

  it('MP5: sends medication / licence reminders to family once per due date', () => {
    const label = (r: { name: string }) => `due: ${r.name}`;
    expect(st().sendDueReminders(label, 'en', helper)).toBe(1);
    expect(useAlerts.getState().alerts[0]).toMatchObject({ source: 'carePet', title: 'due: Heartworm chewable', titleLang: 'en' });
    expect(st().sendDueReminders(label, 'en', helper)).toBe(0);
    setClock(() => new Date(2026, 10, 23, 9));
    expect(st().sendDueReminders(label, 'en', helper)).toBe(1);
    expect(useAlerts.getState().alerts[0].title).toBe('due: AVS dog licence renewal');
  });
});

describe('Today items', () => {
  it('completes items through onComplete and hides it for viewers', () => {
    const items = buildTodayItems(st(), todayKey(), fakeT, { actor: helper, actions: st() });
    const feed = items.find((i) => i.id === 'carePet:feed:pf_mochi_am:2026-11-19');
    const walk = items.find((i) => i.id === 'carePet:duty:pet_mochi:walk:07:30:2026-11-19');
    const bath = items.find((i) => i.id === 'carePet:groom:pg_bath:2026-11-19');
    expect(feed?.title).toBe('today.feed:{"pet":"Mochi"}');
    feed?.onComplete?.();
    walk?.onComplete?.();
    bath?.onComplete?.();
    expect(st().feedLogs).toHaveLength(1);
    expect(st().careLogs.some((l) => l.duty === 'walk' && l.slot === '07:30')).toBe(true);
    const after = buildTodayItems(st(), todayKey(), fakeT, { actor: helper, actions: st() });
    expect(after.find((i) => i.id === feed?.id)?.status).toBe('done');
    expect(after.find((i) => i.id === bath?.id)).toMatchObject({ status: 'done', onComplete: undefined });
    const viewer = buildTodayItems(st(), todayKey(), fakeT, { actor: viewerActor, actions: st() });
    expect(viewer.every((i) => i.onComplete === undefined)).toBe(true);
  });

  it('completes medications and vet appointments from Today', () => {
    setClock(() => new Date(2026, 10, 21, 9));
    const items = buildTodayItems(st(), todayKey(), fakeT, { actor: helper, actions: st() });
    items.find((i) => i.id === 'carePet:appt:pa_checkup')?.onComplete?.();
    expect(st().appointments[0].done).toBe(true);
    setClock(() => new Date(2026, 10, 22, 9));
    const meds = buildTodayItems(st(), todayKey(), fakeT, { actor: helper, actions: st() });
    meds.find((i) => i.id === 'carePet:med:pm_heartworm:2026-11-22')?.onComplete?.();
    expect(st().medications.find((m) => m.id === 'pm_heartworm')?.nextDue).toBe('2026-12-22');
  });

  it('useTodayItems respects the household pets switch and role', async () => {
    const { result } = await renderHook(() => useTodayItems());
    expect(result.current.length).toBeGreaterThan(0);
    expect(result.current.every((i) => typeof i.onComplete === 'function' || i.status === 'done')).toBe(true);
    await act(() => useSession.getState().switchMember(DEMO_IDS.viewer));
    expect(result.current.every((i) => i.onComplete === undefined)).toBe(true);
    await act(() => useSession.getState().updateHousehold({ care: { elderly: true, children: true, pets: false } }));
    expect(result.current).toEqual([]);
  });

  it('asTranslate forwards interpolation', () => {
    const t = asTranslate(((k: string, o: Record<string, unknown>) => `${k}/${String(o.pet ?? '')}`) as never);
    expect(t('x', { pet: 'Mochi' })).toBe('x/Mochi');
    expect(t('y')).toBe('y/');
  });
});
