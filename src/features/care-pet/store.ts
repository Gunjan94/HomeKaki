import { notifyFamily } from '@/core/alerts/store';
import { addToShopping } from '@/core/contracts/shopping';
import { now, toDateKey, todayKey } from '@/core/data/clock';
import { newId } from '@/core/data/ids';
import { createPersistedStore } from '@/core/data/persisted-store';
import type { CareDuty } from './domain/duties';
import { healthAlertSeverity, SYMPTOM_ICONS } from './domain/health';
import { completeMedication, remindersToSend, upcomingReminders, type Reminder } from './domain/schedule';
import type {
  AppointmentInput, FeedingInput, GroomingInput, HealthNoteInput, MedicationInput, PetInput, SupplyInput,
} from './domain/schemas';
import type { Pet, PetData } from './domain/types';
import { seedPetData } from './seed';

/** Labels the store needs for alerts; screens pass already-localised strings. */
export interface HealthAlertText {
  readonly title: string;
  readonly titleLang: string;
  readonly body?: string;
}

export interface PetActions {
  addPet: (input: PetInput) => string;
  updatePet: (id: string, input: PetInput) => void;
  removePet: (id: string) => void;
  addFeeding: (input: FeedingInput) => string;
  setFeedingPhoto: (id: string, photoUri: string | undefined) => void;
  removeFeeding: (id: string) => void;
  logFed: (scheduleId: string, memberId: string) => void;
  logCare: (petId: string, duty: CareDuty, slot: string, memberId: string) => void;
  addGrooming: (input: GroomingInput) => string;
  markGroomed: (id: string) => void;
  removeGrooming: (id: string) => void;
  addMedication: (input: MedicationInput) => string;
  markMedicationDone: (id: string) => void;
  removeMedication: (id: string) => void;
  addAppointment: (input: AppointmentInput) => string;
  completeAppointment: (id: string) => void;
  removeAppointment: (id: string) => void;
  addHealthNote: (input: HealthNoteInput, memberId: string, alert: HealthAlertText) => string;
  reportLowSupply: (input: SupplyInput, memberId: string) => string | null;
  sendDueReminders: (label: (r: Reminder) => string, lang: string) => number;
}

export type PetState = PetData & PetActions;

const stamp = () => now().toISOString();

export const usePetStore = createPersistedStore<PetData, PetActions>('carePet', seedPetData, (set, get) => ({
  addPet: (input) => {
    const id = newId('pet');
    const pet: Pet = { ...input, id };
    set({ pets: [...get().pets, pet] });
    return id;
  },
  updatePet: (id, input) => set({ pets: get().pets.map((p) => (p.id === id ? { ...input, id } : p)) }),
  removePet: (id) => {
    const s = get();
    const keep = <T extends { petId: string }>(xs: readonly T[]) => xs.filter((x) => x.petId !== id);
    set({
      pets: s.pets.filter((p) => p.id !== id),
      feedings: keep(s.feedings), feedLogs: keep(s.feedLogs), careLogs: keep(s.careLogs), grooming: keep(s.grooming),
      medications: keep(s.medications), appointments: keep(s.appointments), healthNotes: keep(s.healthNotes),
    });
  },

  addFeeding: (input) => {
    const id = newId('pf');
    set({ feedings: [...get().feedings, { ...input, id }] });
    return id;
  },
  setFeedingPhoto: (id, photoUri) =>
    set({ feedings: get().feedings.map((f) => (f.id === id ? { ...f, photoUri } : f)) }),
  removeFeeding: (id) => set({ feedings: get().feedings.filter((f) => f.id !== id) }),
  logFed: (scheduleId, memberId) => {
    const s = get();
    const schedule = s.feedings.find((f) => f.id === scheduleId);
    const date = todayKey();
    if (!schedule || s.feedLogs.some((l) => l.scheduleId === scheduleId && l.date === date)) return;
    set({ feedLogs: [...s.feedLogs, { id: newId('pfl'), scheduleId, petId: schedule.petId, date, at: stamp(), byMemberId: memberId }] });
  },

  logCare: (petId, duty, slot, memberId) => {
    const s = get();
    const date = todayKey();
    if (!s.pets.some((p) => p.id === petId)) return;
    if (s.careLogs.some((l) => l.petId === petId && l.duty === duty && l.slot === slot && l.date === date)) return;
    set({ careLogs: [...s.careLogs, { id: newId('pcl'), petId, duty, slot, date, at: stamp(), byMemberId: memberId }] });
  },

  addGrooming: (input) => {
    const id = newId('pg');
    set({ grooming: [...get().grooming, { ...input, id, createdOn: todayKey() }] });
    return id;
  },
  markGroomed: (id) => set({ grooming: get().grooming.map((g) => (g.id === id ? { ...g, lastDone: todayKey() } : g)) }),
  removeGrooming: (id) => set({ grooming: get().grooming.filter((g) => g.id !== id) }),

  addMedication: (input) => {
    const id = newId('pm');
    set({ medications: [...get().medications, { ...input, id, active: true }] });
    return id;
  },
  markMedicationDone: (id) =>
    set({ medications: get().medications.map((m) => (m.id === id && m.active ? completeMedication(m, todayKey()) : m)) }),
  removeMedication: (id) => set({ medications: get().medications.filter((m) => m.id !== id) }),

  addAppointment: (input) => {
    const id = newId('pa');
    set({ appointments: [...get().appointments, { ...input, id, done: false }] });
    return id;
  },
  completeAppointment: (id) => set({ appointments: get().appointments.map((a) => (a.id === id ? { ...a, done: true } : a)) }),
  removeAppointment: (id) => set({ appointments: get().appointments.filter((a) => a.id !== id) }),

  addHealthNote: (input, memberId, alert) => {
    const id = newId('ph');
    const alertId = notifyFamily({
      source: 'carePet', severity: healthAlertSeverity(input.symptom), icon: SYMPTOM_ICONS[input.symptom],
      title: alert.title, titleLang: alert.titleLang, body: alert.body, href: '/care-pet/health', fromMemberId: memberId,
    });
    set({ healthNotes: [{ ...input, id, at: stamp(), byMemberId: memberId, alertId }, ...get().healthNotes] });
    return id;
  },

  reportLowSupply: (input, memberId) =>
    addToShopping({ name: input.name, lang: input.lang, quantity: input.quantity, category: 'pet', requestedBy: memberId, source: 'carePet' }),

  sendDueReminders: (label, lang) => {
    const s = get();
    const due = remindersToSend(upcomingReminders(s, toDateKey(now())), s.remindedKeys);
    for (const r of due) {
      notifyFamily({
        source: 'carePet', severity: r.state === 'overdue' ? 'warning' : 'info', icon: r.kind === 'licence' ? '📄' : '💊',
        title: label(r), titleLang: lang, href: `/care-pet/${r.petId}`,
      });
    }
    if (due.length > 0) set({ remindedKeys: [...s.remindedKeys, ...due.map((r) => r.key)] });
    return due.length;
  },
}));
