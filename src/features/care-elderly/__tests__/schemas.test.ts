import {
  appointmentInputSchema,
  firstErrorKey,
  medicationInputSchema,
  mealInputSchema,
  parseList,
  profileInputSchema,
  readingInputSchema,
  routineInputSchema,
  thresholdsSchema,
  wellbeingInputSchema,
} from '../domain/schemas';
import { DEFAULT_THRESHOLDS } from '../domain/readings';

describe('zod validation', () => {
  it('validates a care profile (ME1)', () => {
    const ok = profileInputSchema.safeParse({
      name: '  Ah Ma ', lang: 'zh-Hans', conditions: ['Diabetes'], allergies: [], diets: ['diabetic', 'diabetic', 'soft'],
      mobilityAids: ['Walking stick'], contacts: { doctorName: 'Dr Lim', clinicPhone: '+65 6788 1234' },
    });
    expect(ok.success).toBe(true);
    expect(ok.data?.name).toBe('Ah Ma');
    expect(ok.data?.diets).toEqual(['diabetic', 'soft']);
    expect(ok.data?.avatarEmoji).toBe('👵');
    const bad = profileInputSchema.safeParse({ name: '', lang: 'en', contacts: { doctorPhone: 'abc' } });
    expect(bad.success).toBe(false);
    expect(firstErrorKey(bad)).toBe('errors.name');
    expect(firstErrorKey(profileInputSchema.safeParse({ name: 'x', lang: 'en', contacts: { doctorPhone: 'abc' } }))).toBe('errors.phone');
    expect(profileInputSchema.safeParse({ name: 'x', lang: 'en', diets: ['keto'] }).success).toBe(false);
  });

  it('validates thresholds (min ≤ max)', () => {
    expect(thresholdsSchema.safeParse(DEFAULT_THRESHOLDS).success).toBe(true);
    const bad = thresholdsSchema.safeParse({ ...DEFAULT_THRESHOLDS, sugar: { min: 10, max: 4 } });
    expect(firstErrorKey(bad)).toBe('errors.range');
  });

  it('validates a medication (ME2): times sorted and unique', () => {
    const ok = medicationInputSchema.parse({ name: 'Metformin', lang: 'en', dose: '1 tablet', times: ['20:00', '08:00', '08:00'], food: 'after' });
    expect(ok.times).toEqual(['08:00', '20:00']);
    expect(ok.unitsPerDose).toBe(1);
    expect(firstErrorKey(medicationInputSchema.safeParse({ name: 'M', lang: 'en', dose: '1', times: [], food: 'after' }))).toBe('errors.times');
    expect(firstErrorKey(medicationInputSchema.safeParse({ name: 'M', lang: 'en', dose: '1', times: ['25:00'], food: 'after' }))).toBe('errors.time');
    expect(medicationInputSchema.safeParse({ name: 'M', lang: 'en', dose: '1', times: ['08:00'], food: 'after', stock: -1 }).success).toBe(false);
  });

  it('validates meals and fluids (ME3)', () => {
    expect(mealInputSchema.safeParse({ kind: 'meal', text: 'Porridge', lang: 'en' }).success).toBe(true);
    expect(firstErrorKey(mealInputSchema.safeParse({ kind: 'fluid', text: 'Water', lang: 'en' }))).toBe('errors.amount');
    expect(mealInputSchema.safeParse({ kind: 'fluid', text: 'Water', lang: 'en', amountMl: 250 }).success).toBe(true);
    expect(firstErrorKey(mealInputSchema.safeParse({ kind: 'meal', text: ' ', lang: 'en' }))).toBe('errors.text');
  });

  it('validates readings with plausible ranges (ME5)', () => {
    expect(readingInputSchema.safeParse({ kind: 'bp', value: 120, value2: 80 }).success).toBe(true);
    expect(firstErrorKey(readingInputSchema.safeParse({ kind: 'bp', value: 120 }))).toBe('errors.reading');
    expect(firstErrorKey(readingInputSchema.safeParse({ kind: 'sugar', value: 99 }))).toBe('errors.reading');
    expect(readingInputSchema.safeParse({ kind: 'temperature', value: 36.9 }).success).toBe(true);
    expect(readingInputSchema.safeParse({ kind: 'weight', value: 10 }).success).toBe(false);
    expect(readingInputSchema.safeParse({ kind: 'sugar', value: Number.NaN }).success).toBe(false);
  });

  it('validates appointments (ME6), routines (ME4) and wellbeing (ME7)', () => {
    expect(appointmentInputSchema.safeParse({ place: 'gp', clinicName: 'Dr Tan Clinic', lang: 'en', at: '2026-11-22T01:30:00.000Z' }).success).toBe(true);
    expect(firstErrorKey(appointmentInputSchema.safeParse({ place: 'gp', clinicName: 'X', lang: 'en', at: 'tomorrow' }))).toBe('errors.date');
    expect(routineInputSchema.safeParse({ kind: 'physio', lang: 'en', time: '10:00' }).success).toBe(true);
    expect(routineInputSchema.safeParse({ kind: 'dance', lang: 'en' }).success).toBe(false);
    expect(wellbeingInputSchema.safeParse({ mood: 3 }).success).toBe(true);
    expect(wellbeingInputSchema.safeParse({ mood: 4 }).success).toBe(false);
    expect(firstErrorKey(wellbeingInputSchema.safeParse({}))).toBe('errors.wellbeing');
    expect(wellbeingInputSchema.safeParse({ incident: { kind: 'fall', note: 'In bathroom', lang: 'id' } }).success).toBe(true);
  });

  it('parses comma or newline separated lists', () => {
    expect(parseList('Diabetes, high BP\n\n arthritis ,')).toEqual(['Diabetes', 'high BP', 'arthritis']);
    expect(parseList('')).toEqual([]);
  });

  it('returns a generic key when there is no error', () => {
    expect(firstErrorKey(wellbeingInputSchema.safeParse({ mood: 1 }))).toBeUndefined();
  });
});
