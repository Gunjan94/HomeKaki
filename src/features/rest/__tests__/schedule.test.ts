import { weeklyRestStatus } from '@/core/contracts/rest';
import {
  monthRestDays,
  patternStatus,
  resolveRestStatus,
  upcomingRestDates,
  upcomingWorkDates,
  type RestState,
} from '../domain/schedule';
import type { LeaveRecord, RestPattern, RestProposal } from '../domain/types';

const SUN: RestPattern = { kind: 'full', dayOfWeek: 0 };
const HALVES: RestPattern = { kind: 'halfDays', halves: [{ dayOfWeek: 3, part: 'pm' }, { dayOfWeek: 6, part: 'am' }] };

const proposal = (p: Partial<RestProposal>): RestProposal => ({
  id: 'p1', date: '2026-11-22', status: 'approved', proposedBy: 'h', createdAt: '2026-11-19T00:00:00.000Z', ...p,
});
const leave = (l: Partial<LeaveRecord>): LeaveRecord => ({
  id: 'l1', type: 'annual', from: '2026-11-24', to: '2026-11-26', status: 'approved', createdBy: 'h',
  createdAt: '2026-11-19T00:00:00.000Z', ...l,
});
const state = (s: Partial<RestState>): RestState => ({ pattern: SUN, proposals: [], leave: [], ...s });

describe('patternStatus', () => {
  it('marks the full rest day', () => {
    expect(patternStatus('2026-11-22', SUN)).toBe('restFull');
    expect(patternStatus('2026-11-23', SUN)).toBe('work');
  });
  it('marks each half day with its part', () => {
    expect(patternStatus('2026-11-25', HALVES)).toBe('restHalfPm'); // Wednesday
    expect(patternStatus('2026-11-28', HALVES)).toBe('restHalfAm'); // Saturday
    expect(patternStatus('2026-11-22', HALVES)).toBe('work');
  });
  it('falls back to the household weekly rest day when no pattern is set', () => {
    expect(patternStatus('2026-11-22', null, 0)).toBe(weeklyRestStatus('2026-11-22', 0));
    expect(patternStatus('2026-11-21', null, 6)).toBe('restFull');
    expect(patternStatus('2026-11-22', null, undefined)).toBe('work');
  });
});

describe('resolveRestStatus', () => {
  it('uses the weekly pattern by default', () => {
    expect(resolveRestStatus('2026-11-22', state({}))).toBe('restFull');
    expect(resolveRestStatus('2026-11-23', state({}))).toBe('work');
  });

  it('returns leave for any day inside approved leave (inclusive), even a rest day', () => {
    const s = state({ leave: [leave({ from: '2026-11-21', to: '2026-11-23' })] });
    expect(resolveRestStatus('2026-11-21', s)).toBe('leave');
    expect(resolveRestStatus('2026-11-22', s)).toBe('leave');
    expect(resolveRestStatus('2026-11-23', s)).toBe('leave');
    expect(resolveRestStatus('2026-11-24', s)).toBe('work');
  });

  it('ignores pending or declined leave', () => {
    const s = state({ leave: [leave({ status: 'pending' }), leave({ id: 'l2', status: 'declined', from: '2026-11-27', to: '2026-11-27' })] });
    expect(resolveRestStatus('2026-11-25', s)).toBe('work');
    expect(resolveRestStatus('2026-11-27', s)).toBe('work');
  });

  it('moves the rest day for an approved swap', () => {
    const s = state({ proposals: [proposal({ date: '2026-11-22', swapTo: '2026-11-25' })] });
    expect(resolveRestStatus('2026-11-22', s)).toBe('work');
    expect(resolveRestStatus('2026-11-25', s)).toBe('restFull');
  });

  it('carries a half-day status over to the swap target', () => {
    const s = state({ pattern: HALVES, proposals: [proposal({ date: '2026-11-25', swapTo: '2026-11-26' })] });
    expect(resolveRestStatus('2026-11-25', s)).toBe('work');
    expect(resolveRestStatus('2026-11-26', s)).toBe('restHalfPm');
  });

  it('ignores pending and declined swaps', () => {
    const s = state({
      proposals: [
        proposal({ status: 'pending', swapTo: '2026-11-25' }),
        proposal({ id: 'p2', status: 'declined', date: '2026-11-29', swapTo: '2026-11-30' }),
      ],
    });
    expect(resolveRestStatus('2026-11-22', s)).toBe('restFull');
    expect(resolveRestStatus('2026-11-25', s)).toBe('work');
    expect(resolveRestStatus('2026-11-30', s)).toBe('work');
  });

  it('treats an approved plan without swap as a full rest day on that date', () => {
    const s = state({ proposals: [proposal({ date: '2026-11-27' })] });
    expect(resolveRestStatus('2026-11-27', s)).toBe('restFull');
  });

  it('lets leave win over an approved swap target', () => {
    const s = state({
      proposals: [proposal({ date: '2026-11-22', swapTo: '2026-11-25' })],
      leave: [leave({ from: '2026-11-25', to: '2026-11-25' })],
    });
    expect(resolveRestStatus('2026-11-25', s)).toBe('leave');
  });

  it('follows a chain of approved swaps so one rest day stays one rest day', () => {
    // A: Sun 22 → Sat 21 approved first, then B: Sat 21 → Wed 25.
    const s = state({
      proposals: [
        proposal({ id: 'b', date: '2026-11-21', swapTo: '2026-11-25' }),
        proposal({ id: 'a', date: '2026-11-22', swapTo: '2026-11-21' }),
      ],
    });
    expect(resolveRestStatus('2026-11-22', s)).toBe('work');
    expect(resolveRestStatus('2026-11-21', s)).toBe('work');
    expect(resolveRestStatus('2026-11-25', s)).toBe('restFull');
    expect(monthRestDays(2026, 11, s).filter((d) => d.dateKey >= '2026-11-16' && d.dateKey <= '2026-11-28'))
      .toEqual([{ dateKey: '2026-11-25', status: 'restFull' }]);
  });

  it('carries a half day and an approved extra day along a chain', () => {
    const halves = state({
      pattern: HALVES,
      proposals: [
        proposal({ id: 'a', date: '2026-11-25', swapTo: '2026-11-26' }),
        proposal({ id: 'b', date: '2026-11-26', swapTo: '2026-11-27' }),
      ],
    });
    expect(resolveRestStatus('2026-11-26', halves)).toBe('work');
    expect(resolveRestStatus('2026-11-27', halves)).toBe('restHalfPm');
    const plan = state({
      proposals: [proposal({ id: 'plan', date: '2026-11-23' }), proposal({ id: 'move', date: '2026-11-23', swapTo: '2026-11-24' })],
    });
    expect(resolveRestStatus('2026-11-23', plan)).toBe('work');
    expect(resolveRestStatus('2026-11-24', plan)).toBe('restFull');
  });

  it('restores the original rest day when a swap is swapped back', () => {
    // A: Sun 22 → Mon 23 approved, then B: Mon 23 → Sun 22 (undo). One rest day must remain, on Sun.
    const s = state({
      proposals: [
        proposal({ id: 'a', date: '2026-11-22', swapTo: '2026-11-23' }),
        proposal({ id: 'b', date: '2026-11-23', swapTo: '2026-11-22' }),
      ],
    });
    expect(resolveRestStatus('2026-11-22', s)).toBe('restFull');
    expect(resolveRestStatus('2026-11-23', s)).toBe('work');
    expect(monthRestDays(2026, 11, s).filter((d) => d.dateKey >= '2026-11-16' && d.dateKey <= '2026-11-28'))
      .toEqual([{ dateKey: '2026-11-22', status: 'restFull' }]);
  });

  it('terminates on a cycle of swaps', () => {
    const s = state({
      proposals: [
        proposal({ id: 'a', date: '2026-11-22', swapTo: '2026-11-23' }),
        proposal({ id: 'b', date: '2026-11-23', swapTo: '2026-11-22' }),
        proposal({ id: 'c', date: '2026-11-22', swapTo: '2026-11-24' }),
      ],
    });
    expect(resolveRestStatus('2026-11-22', s)).toBe('work');
    expect(resolveRestStatus('2026-11-24', s)).toBe('restFull');
  });

  it('treats a swap from a non-rest day as moving a full day', () => {
    const s = state({ proposals: [proposal({ date: '2026-11-23', swapTo: '2026-11-24' })] });
    expect(resolveRestStatus('2026-11-24', s)).toBe('restFull');
    expect(resolveRestStatus('2026-11-23', s)).toBe('work');
  });

  it('falls back to weeklyRestStatus when no pattern is configured', () => {
    const s = state({ pattern: null, fallbackRestDayOfWeek: 6 });
    expect(resolveRestStatus('2026-11-21', s)).toBe('restFull');
    expect(resolveRestStatus('2026-11-22', s)).toBe('work');
    expect(resolveRestStatus('2026-11-22', state({ pattern: null }))).toBe('work');
  });
});

describe('calendar helpers', () => {
  it('lists the non-work days of a month with their status', () => {
    const s = state({ proposals: [proposal({ date: '2026-11-22', swapTo: '2026-11-25' })], leave: [leave({ from: '2026-11-30', to: '2026-11-30', type: 'medical' })] });
    expect(monthRestDays(2026, 11, s)).toEqual([
      { dateKey: '2026-11-01', status: 'restFull' },
      { dateKey: '2026-11-08', status: 'restFull' },
      { dateKey: '2026-11-15', status: 'restFull' },
      { dateKey: '2026-11-25', status: 'restFull' },
      { dateKey: '2026-11-29', status: 'restFull' },
      { dateKey: '2026-11-30', status: 'leave' },
    ]);
  });

  it('lists upcoming rest days (not leave) from a date', () => {
    expect(upcomingRestDates('2026-11-19', state({}), 3)).toEqual(['2026-11-22', '2026-11-29', '2026-12-06']);
    expect(upcomingRestDates('2026-11-22', state({}), 1)).toEqual(['2026-11-22']);
    expect(upcomingRestDates('2026-11-19', state({ pattern: null }), 3, 14)).toEqual([]);
  });

  it('lists upcoming work days after a date', () => {
    expect(upcomingWorkDates('2026-11-20', state({}), 3)).toEqual(['2026-11-21', '2026-11-23', '2026-11-24']);
  });
});
