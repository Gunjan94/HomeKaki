import { addsToShopping, availableResolutions, canAdvance, openRequestCount } from '../domain/requests';
import type { HelperRequest } from '../domain/types';
import { commentSchema, firstError, parseAmountCents, requestInputSchema, responseSchema, taskInputSchema } from '../domain/validation';

const req = (over: Partial<HelperRequest> = {}): HelperRequest => ({
  id: 'r', kind: 'question', text: 'q', lang: 'id', createdBy: 'h', createdAt: '', updatedAt: '', status: 'new', resolutions: [], ...over,
});

describe('requests domain (C1-C3)', () => {
  it('status only moves forward', () => {
    expect(canAdvance('new', 'seen')).toBe(true);
    expect(canAdvance('new', 'done')).toBe(true);
    expect(canAdvance('approved', 'seen')).toBe(false);
    expect(canAdvance('done', 'done')).toBe(false);
  });
  it('groceries and low items go to shopping', () => {
    expect(addsToShopping('groceries')).toBe(true);
    expect(addsToShopping('itemLow')).toBe(true);
    expect(addsToShopping('needMoney')).toBe(false);
  });
  it('offers one-tap conversions per kind, minus ones already used', () => {
    expect(availableResolutions(req({ kind: 'needMoney' }))).toEqual(['topUp', 'task']);
    expect(availableResolutions(req({ kind: 'itemLow', resolutions: [{ kind: 'shopping', refId: 's1' }] }))).toEqual(['task']);
    expect(availableResolutions(req({ kind: 'applianceBroken' }))).toEqual(['task', 'shopping']);
    expect(availableResolutions(req({ status: 'done' }))).toEqual([]);
  });
  it('counts new requests', () => {
    expect(openRequestCount([req(), req({ status: 'seen' })])).toBe(1);
  });
});

describe('validation', () => {
  const base = { title: ' Sweep ', lang: 'en', icon: '🧹', repeat: { kind: 'daily' }, startDateKey: '2026-11-19', createdBy: 'm' };
  it('parses a task with defaults and trims', () => {
    const r = taskInputSchema.parse(base);
    expect(r).toMatchObject({ title: 'Sweep', durationMin: 30, steps: [], proofRequired: false, urgent: false, source: 'manual' });
  });
  it('rejects bad tasks with i18n error keys', () => {
    const bad = (over: object) => {
      const r = taskInputSchema.safeParse({ ...base, ...over });
      return r.success ? null : firstError(r.error);
    };
    expect(bad({ title: '  ' })).toBe('required');
    expect(bad({ time: '25:00' })).toBe('invalidTime');
    expect(bad({ startDateKey: '2026-13-01' })).toBe('invalidDate');
    expect(bad({ repeat: { kind: 'weekly', daysOfWeek: [] } })).toBe('pickDay');
    expect(bad({ steps: ['ok', ''] })).toBe('required');
  });
  it('requires a reason for cant-do and an item for need-item', () => {
    expect(responseSchema.safeParse({ status: 'done' }).success).toBe(true);
    const r = responseSchema.safeParse({ status: 'cantDo', reason: ' ' });
    expect(r.success ? '' : firstError(r.error)).toBe('reasonRequired');
    const i = responseSchema.safeParse({ status: 'needItem' });
    expect(i.success ? '' : firstError(i.error)).toBe('itemRequired');
  });
  it('validates comments and requests', () => {
    expect(commentSchema.safeParse({ text: '', lang: 'en' }).success).toBe(false);
    expect(requestInputSchema.safeParse({ kind: 'question', text: 'Can I?', lang: 'id' }).success).toBe(true);
    const m = requestInputSchema.safeParse({ kind: 'needMoney', text: 'Market', lang: 'id' });
    expect(m.success ? '' : firstError(m.error)).toBe('amountRequired');
    expect(requestInputSchema.safeParse({ kind: 'nope', text: 'x', lang: 'id' }).success).toBe(false);
  });
  it('parses money amounts', () => {
    expect(parseAmountCents('12')).toBe(1200);
    expect(parseAmountCents('12.5')).toBe(1250);
    expect(parseAmountCents('0,05')).toBe(5);
    expect(parseAmountCents('0')).toBeNull();
    expect(parseAmountCents('abc')).toBeNull();
  });
});
