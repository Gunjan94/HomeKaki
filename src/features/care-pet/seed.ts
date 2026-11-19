import { now, toDateKey } from '@/core/data/clock';
import { DEMO_IDS } from '@/core/demo/household-seed';
import { addDaysToKey } from './domain/dates';
import type { PetData } from './domain/types';

export const DEMO_PET_IDS = { dog: 'pet_mochi', fish: 'pet_bubbles' } as const;

/** Demo pets for the Tan family, relative to today so the schedule always has content. */
export function seedPetData(): PetData {
  const today = toDateKey(now());
  const day = (n: number) => addDaysToKey(today, n);
  const { dog, fish } = DEMO_PET_IDS;
  return {
    pets: [
      {
        id: dog, name: 'Mochi', type: 'dog', breed: 'Shiba Inu', diet: 'Dry kibble, no table food',
        allergies: ['Chicken'], vetClinic: 'Mount Pleasant Vet Centre (Tampines)', vetPhone: '+65 6250 8333',
        microchip: '900164000123456', lang: 'en',
      },
      { id: fish, name: 'Bubbles', type: 'fish', diet: 'Flakes, a small pinch', allergies: [], lang: 'en' },
    ],
    feedings: [
      { id: 'pf_mochi_am', petId: dog, time: '08:00', food: 'Salmon kibble', portion: '1 cup (90 g)', lang: 'en' },
      { id: 'pf_mochi_pm', petId: dog, time: '18:00', food: 'Salmon kibble', portion: '1 cup (90 g)', lang: 'en' },
      { id: 'pf_bubbles', petId: fish, time: '09:00', food: 'Fish flakes', portion: '1 pinch', lang: 'en' },
    ],
    feedLogs: [],
    careLogs: [
      { id: 'pc_tank', petId: fish, duty: 'tankClean', slot: 'any', date: day(-7), at: `${day(-7)}T10:00:00.000Z`, byMemberId: DEMO_IDS.helper },
    ],
    grooming: [
      { id: 'pg_bath', petId: dog, kind: 'bath', everyWeeks: 2, lastDone: day(-14), createdOn: day(-60) },
      { id: 'pg_groom', petId: dog, kind: 'grooming', everyWeeks: 6, lastDone: day(-38), createdOn: day(-60) },
    ],
    medications: [
      { id: 'pm_heartworm', petId: dog, kind: 'medication', name: 'Heartworm chewable', dose: '1 tablet', everyDays: 30, nextDue: day(3), active: true, lang: 'en' },
      { id: 'pm_dhpp', petId: dog, kind: 'vaccination', name: 'DHPPi booster', everyDays: 365, nextDue: day(45), active: true, lang: 'en' },
      { id: 'pm_licence', petId: dog, kind: 'licence', name: 'AVS dog licence renewal', everyDays: 365, nextDue: day(10), active: true, lang: 'en' },
    ],
    appointments: [
      { id: 'pa_checkup', petId: dog, date: day(2), time: '10:30', clinic: 'Mount Pleasant Vet Centre (Tampines)', reason: 'Annual check-up', lang: 'en', done: false },
    ],
    healthNotes: [
      { id: 'ph_1', petId: dog, symptom: 'notEating', text: 'Mochi tidak habis makan pagi', lang: 'id', at: `${day(-3)}T01:30:00.000Z`, byMemberId: DEMO_IDS.helper },
    ],
    remindedKeys: [],
  };
}
