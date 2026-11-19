import { leaveInputSchema, proposalInputSchema, restPatternSchema, validateLeave, validateProposal } from '../domain/validation';
import type { RestState } from '../domain/schedule';
import type { LeaveRecord, RestProposal } from '../domain/types';

const base: RestState = { pattern: { kind: 'full', dayOfWeek: 0 }, proposals: [], leave: [] };
const TODAY = '2026-11-19';

describe('restPatternSchema', () => {
  it('accepts a full day and two half days on different days', () => {
    expect(restPatternSchema.safeParse({ kind: 'full', dayOfWeek: 6 }).success).toBe(true);
    expect(restPatternSchema.safeParse({ kind: 'halfDays', halves: [{ dayOfWeek: 1, part: 'am' }, { dayOfWeek: 4, part: 'pm' }] }).success).toBe(true);
  });
  it('rejects out-of-range days, bad parts and both halves on the same day', () => {
    expect(restPatternSchema.safeParse({ kind: 'full', dayOfWeek: 7 }).success).toBe(false);
    expect(restPatternSchema.safeParse({ kind: 'full', dayOfWeek: 1.5 }).success).toBe(false);
    expect(restPatternSchema.safeParse({ kind: 'halfDays', halves: [{ dayOfWeek: 1, part: 'noon' }, { dayOfWeek: 2, part: 'am' }] }).success).toBe(false);
    expect(restPatternSchema.safeParse({ kind: 'halfDays', halves: [{ dayOfWeek: 1, part: 'am' }, { dayOfWeek: 1, part: 'pm' }] }).success).toBe(false);
    expect(restPatternSchema.safeParse({ kind: 'halfDays', halves: [{ dayOfWeek: 1, part: 'am' }] }).success).toBe(false);
  });
});

describe('proposalInputSchema / validateProposal', () => {
  it('rejects malformed input', () => {
    expect(proposalInputSchema.safeParse({ date: '2026-11-31' }).success).toBe(false);
    expect(proposalInputSchema.safeParse({ date: '2026-11-22', swapTo: '2026-11-22' }).success).toBe(false);
    expect(proposalInputSchema.safeParse({ date: '2026-11-22', note: { text: 'x'.repeat(501), lang: 'en' } }).success).toBe(false);
    expect(validateProposal({ date: 'nope' }, base, TODAY)).toEqual({ ok: false, error: 'invalid' });
  });

  it('accepts a swap from a rest day to a future work day and trims an empty note away', () => {
    const r = validateProposal({ date: '2026-11-22', swapTo: '2026-11-25', note: { text: '  ', lang: 'id' } }, base, TODAY);
    expect(r).toEqual({ ok: true, value: { date: '2026-11-22', swapTo: '2026-11-25' } });
  });

  it('keeps a trimmed note with its language', () => {
    const r = validateProposal({ date: '2026-11-22', swapTo: '2026-11-25', note: { text: ' Ke gereja ', lang: 'id' } }, base, TODAY);
    expect(r).toEqual({ ok: true, value: { date: '2026-11-22', swapTo: '2026-11-25', note: { text: 'Ke gereja', lang: 'id' } } });
  });

  it('rejects past dates', () => {
    expect(validateProposal({ date: '2026-11-15', swapTo: '2026-11-25' }, base, TODAY)).toEqual({ ok: false, error: 'pastDate' });
    expect(validateProposal({ date: '2026-11-22', swapTo: '2026-11-18' }, base, TODAY)).toEqual({ ok: false, error: 'pastDate' });
  });

  it('requires the swapped-from date to be a rest day and the target to be a work day', () => {
    expect(validateProposal({ date: '2026-11-23', swapTo: '2026-11-25' }, base, TODAY)).toEqual({ ok: false, error: 'notRestDay' });
    expect(validateProposal({ date: '2026-11-22', swapTo: '2026-11-29' }, base, TODAY)).toEqual({ ok: false, error: 'alreadyRestDay' });
  });

  it('requires a plan (no swap) to be on a work day', () => {
    expect(validateProposal({ date: '2026-11-25' }, base, TODAY)).toEqual({ ok: true, value: { date: '2026-11-25' } });
    expect(validateProposal({ date: '2026-11-22' }, base, TODAY)).toEqual({ ok: false, error: 'alreadyRestDay' });
  });

  it('rejects a duplicate pending proposal for the same date', () => {
    const pending: RestProposal = { id: 'p', date: '2026-11-22', swapTo: '2026-11-24', status: 'pending', proposedBy: 'h', createdAt: '' };
    expect(validateProposal({ date: '2026-11-22', swapTo: '2026-11-25' }, { ...base, proposals: [pending] }, TODAY)).toEqual({ ok: false, error: 'duplicate' });
  });

  it('rejects a pending proposal that lands on the same target day', () => {
    const swap: RestProposal = { id: 'p', date: '2026-11-22', swapTo: '2026-11-25', status: 'pending', proposedBy: 'h', createdAt: '' };
    expect(validateProposal({ date: '2026-11-29', swapTo: '2026-11-25' }, { ...base, proposals: [swap] }, TODAY)).toEqual({ ok: false, error: 'duplicate' });
    expect(validateProposal({ date: '2026-11-25' }, { ...base, proposals: [swap] }, TODAY)).toEqual({ ok: false, error: 'duplicate' });
    const plan: RestProposal = { id: 'q', date: '2026-11-26', status: 'pending', proposedBy: 'h', createdAt: '' };
    expect(validateProposal({ date: '2026-11-29', swapTo: '2026-11-26' }, { ...base, proposals: [plan] }, TODAY)).toEqual({ ok: false, error: 'duplicate' });
    expect(validateProposal({ date: '2026-11-29', swapTo: '2026-11-27' }, { ...base, proposals: [swap, plan] }, TODAY).ok).toBe(true);
  });

  it('rejects dates during approved leave', () => {
    const l: LeaveRecord = { id: 'l', type: 'annual', from: '2026-11-25', to: '2026-11-26', status: 'approved', createdBy: 'h', createdAt: '' };
    expect(validateProposal({ date: '2026-11-22', swapTo: '2026-11-25' }, { ...base, leave: [l] }, TODAY)).toEqual({ ok: false, error: 'onLeave' });
  });
});

describe('leaveInputSchema / validateLeave', () => {
  it('accepts a valid record and drops an empty note', () => {
    expect(validateLeave({ type: 'medical', from: '2026-11-20', to: '2026-11-21', note: { text: '', lang: 'en' } }, [])).toEqual({
      ok: true, value: { type: 'medical', from: '2026-11-20', to: '2026-11-21' },
    });
  });
  it('keeps a document photo uri and trimmed note', () => {
    expect(validateLeave({ type: 'medical', from: '2026-11-20', to: '2026-11-20', note: { text: ' MC ', lang: 'en' }, photoUri: 'file:///mc.jpg' }, [])).toEqual({
      ok: true, value: { type: 'medical', from: '2026-11-20', to: '2026-11-20', note: { text: 'MC', lang: 'en' }, photoUri: 'file:///mc.jpg' },
    });
  });
  it('rejects unknown type, bad dates, end before start and very long ranges', () => {
    expect(leaveInputSchema.safeParse({ type: 'holiday', from: '2026-11-20', to: '2026-11-20' }).success).toBe(false);
    expect(validateLeave({ type: 'annual', from: '2026-11-20', to: '2026-11-19' }, [])).toEqual({ ok: false, error: 'endBeforeStart' });
    expect(validateLeave({ type: 'annual', from: '2026-11-20', to: '2027-03-01' }, [])).toEqual({ ok: false, error: 'tooLong' });
    expect(validateLeave({ type: 'annual', from: 'x', to: '2026-11-20' }, [])).toEqual({ ok: false, error: 'invalid' });
  });
  it('rejects overlap with existing active leave', () => {
    const l: LeaveRecord = { id: 'l', type: 'annual', from: '2026-11-25', to: '2026-11-26', status: 'pending', createdBy: 'h', createdAt: '' };
    expect(validateLeave({ type: 'home', from: '2026-11-26', to: '2026-12-01' }, [l])).toEqual({ ok: false, error: 'overlap' });
  });
});
