import { useAlerts } from '@/core/alerts/store';
import { registerShoppingAdder } from '@/core/contracts/shopping';
import { resetClock, setClock, todayKey } from '@/core/data/clock';
import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { initI18n } from '@/core/i18n';
import { DEMO_PET_IDS } from '../seed';
import { usePetStore, type Actor } from '../store';
import { buildTodayItems } from '../today';

const owner: Actor = { id: DEMO_IDS.owner, role: 'owner' };
const helper: Actor = { id: DEMO_IDS.helper, role: 'helper' };
const family: Actor = { id: DEMO_IDS.family, role: 'family' };
const viewer: Actor = { id: DEMO_IDS.viewer, role: 'viewer' };
const st = () => usePetStore.getState();
const DOG = DEMO_PET_IDS.dog;
const FORBIDDEN = { ok: false, error: 'forbidden' };
const pet = { name: 'Kopi', type: 'cat', allergies: [], lang: 'en' };
const feed = { petId: DOG, time: '07:00', food: 'Wet food', portion: '1 can', lang: 'en' };
const med = { petId: DOG, kind: 'medication', name: 'Antibiotic', everyDays: 0, nextDue: '2026-11-19', lang: 'en' };
const appt = { petId: DOG, date: '2026-11-19', time: '15:00', clinic: 'Vet', reason: 'Limp', lang: 'en' };
const groom = { petId: DOG, kind: 'nails', everyWeeks: 4 };
const alertText = { title: 'Mochi: sick', titleLang: 'en' };

beforeAll(() => initI18n('en'));
beforeEach(() => {
  setClock(() => new Date(2026, 10, 19, 9, 0, 0));
  resetAllStores();
  registerShoppingAdder(() => 'shop_1');
});
afterEach(() => {
  resetClock();
  registerShoppingAdder(() => null);
});

describe('#1/#10 the pet store refuses callers without the permission', () => {
  it('helper and family cannot configure pets or schedules', () => {
    const before = JSON.stringify({ ...st() });
    for (const who of [helper, family, viewer]) {
      expect(st().addPet(pet, who)).toEqual(FORBIDDEN);
      expect(st().updatePet(DOG, pet, who)).toEqual(FORBIDDEN);
      expect(st().removePet(DOG, who)).toEqual(FORBIDDEN);
      expect(st().addFeeding(feed, who)).toEqual(FORBIDDEN);
      expect(st().setFeedingPhoto('pf_mochi_am', 'file:///x.jpg', who)).toEqual(FORBIDDEN);
      expect(st().removeFeeding('pf_mochi_am', who)).toEqual(FORBIDDEN);
      expect(st().addGrooming(groom, who)).toEqual(FORBIDDEN);
      expect(st().removeGrooming('pg_bath', who)).toEqual(FORBIDDEN);
      expect(st().addMedication(med, who)).toEqual(FORBIDDEN);
      expect(st().removeMedication('pm_licence', who)).toEqual(FORBIDDEN);
      expect(st().addAppointment(appt, who)).toEqual(FORBIDDEN);
      expect(st().removeAppointment('pa_checkup', who)).toEqual(FORBIDDEN);
    }
    expect(JSON.stringify({ ...st() })).toBe(before);
  });

  it('the viewer cannot log, alert the family, write the shopping list or send reminders', () => {
    const careLogs = st().careLogs;
    expect(st().logFed('pf_mochi_am', viewer)).toEqual(FORBIDDEN);
    expect(st().logCare(DOG, 'walk', '07:30', viewer)).toEqual(FORBIDDEN);
    expect(st().markGroomed('pg_bath', viewer)).toEqual(FORBIDDEN);
    expect(st().markMedicationDone('pm_licence', viewer)).toEqual(FORBIDDEN);
    expect(st().completeAppointment('pa_checkup', viewer)).toEqual(FORBIDDEN);
    expect(st().addHealthNote({ petId: DOG, symptom: 'injury', text: 'Cut', lang: 'en' }, viewer, alertText)).toEqual(FORBIDDEN);
    expect(st().reportLowSupply({ name: 'Kibble', lang: 'en' }, viewer)).toEqual(FORBIDDEN);
    expect(st().sendDueReminders(() => 'due', 'en', viewer)).toBe(0);
    expect(st().feedLogs).toEqual([]);
    expect(st().careLogs).toBe(careLogs);
    expect(useAlerts.getState().alerts).toEqual([]);
  });

  it('the helper can log, report health and low supplies', () => {
    expect(st().logFed('pf_mochi_am', helper).ok).toBe(true);
    expect(st().logCare(DOG, 'walk', '07:30', helper).ok).toBe(true);
    expect(st().markGroomed('pg_bath', helper).ok).toBe(true);
    expect(st().addHealthNote({ petId: DOG, symptom: 'injury', text: 'Cut', lang: 'en' }, helper, alertText).ok).toBe(true);
    expect(st().reportLowSupply({ name: 'Kibble', lang: 'en' }, helper)).toEqual({ ok: true, value: 'shop_1' });
    expect(st().sendDueReminders(() => 'due', 'en', helper)).toBe(1);
  });

  it('Today offers no completion to a viewer actor even with real store actions', () => {
    const items = buildTodayItems(st(), todayKey(), (k) => k, { actor: viewer, actions: st() });
    expect(items.every((i) => i.onComplete === undefined)).toBe(true);
  });
});

describe('#7 the pet store validates its input', () => {
  it('rejects invalid input with the failing fields and does not write', () => {
    expect(st().addPet({ ...pet, name: ' ' }, owner)).toEqual({ ok: false, error: 'invalid', fields: ['name'] });
    expect(st().updatePet(DOG, { ...pet, vetPhone: 'abc' }, owner)).toEqual({ ok: false, error: 'invalid', fields: ['vetPhone'] });
    expect(st().addFeeding({ ...feed, time: '7am' }, owner)).toEqual({ ok: false, error: 'invalid', fields: ['time'] });
    expect(st().addGrooming({ ...groom, everyWeeks: 0 }, owner)).toEqual({ ok: false, error: 'invalid', fields: ['everyWeeks'] });
    expect(st().addMedication({ ...med, nextDue: 'soon' }, owner)).toEqual({ ok: false, error: 'invalid', fields: ['nextDue'] });
    expect(st().addAppointment({ ...appt, clinic: '' }, owner)).toEqual({ ok: false, error: 'invalid', fields: ['clinic'] });
    expect(st().addHealthNote({ petId: DOG, symptom: 'other', text: '', lang: 'en' }, helper, alertText)).toEqual({ ok: false, error: 'invalid', fields: ['text'] });
    expect(st().reportLowSupply({ name: '', lang: 'en' }, helper)).toEqual({ ok: false, error: 'invalid', fields: ['name'] });
    expect(st().pets).toHaveLength(2);
    expect(useAlerts.getState().alerts).toEqual([]);
  });

  it('rejects schedules for unknown pets and unknown ids', () => {
    const NF = { ok: false, error: 'notFound' };
    expect(st().addFeeding({ ...feed, petId: 'ghost' }, owner)).toEqual(NF);
    expect(st().addMedication({ ...med, petId: 'ghost' }, owner)).toEqual(NF);
    expect(st().addHealthNote({ petId: 'ghost', symptom: 'injury', text: 'x', lang: 'en' }, helper, alertText)).toEqual(NF);
    expect(st().updatePet('ghost', pet, owner)).toEqual(NF);
    expect(st().removePet('ghost', owner)).toEqual(NF);
    expect(st().logFed('ghost', helper)).toEqual(NF);
    expect(st().logCare('ghost', 'walk', '07:30', helper)).toEqual(NF);
    expect(st().markGroomed('ghost', helper)).toEqual(NF);
    expect(st().completeAppointment('ghost', helper)).toEqual(NF);
    expect(st().removeMedication('ghost', owner)).toEqual(NF);
  });

  it('accepts valid input as owner and returns the new id', () => {
    const r = st().addPet(pet, owner);
    expect(r.ok).toBe(true);
    expect(st().pets.some((p) => r.ok && p.id === r.value)).toBe(true);
    expect(st().reportLowSupply({ name: 'Kibble', lang: 'en' }, owner).ok).toBe(true);
    registerShoppingAdder(() => null);
    expect(st().reportLowSupply({ name: 'Kibble', lang: 'en' }, owner)).toEqual({ ok: false, error: 'unavailable' });
  });
});
