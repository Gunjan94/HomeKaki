import { leaveDaysInYear, leaveSummary, overlapsLeave, upcomingLeave } from '../domain/leave';
import type { LeaveRecord } from '../domain/types';

const rec = (l: Partial<LeaveRecord>): LeaveRecord => ({
  id: 'l', type: 'annual', from: '2026-11-24', to: '2026-11-26', status: 'approved', createdBy: 'h',
  createdAt: '2026-11-01T00:00:00.000Z', ...l,
});

describe('leave domain', () => {
  it('counts only the days that fall inside a year', () => {
    expect(leaveDaysInYear(rec({}), 2026)).toBe(3);
    expect(leaveDaysInYear(rec({ from: '2026-12-30', to: '2027-01-02' }), 2026)).toBe(2);
    expect(leaveDaysInYear(rec({ from: '2026-12-30', to: '2027-01-02' }), 2027)).toBe(2);
    expect(leaveDaysInYear(rec({}), 2025)).toBe(0);
  });

  it('summarises approved leave days per type for a year', () => {
    const list = [
      rec({ id: 'a' }),
      rec({ id: 'b', type: 'medical', from: '2026-03-02', to: '2026-03-03' }),
      rec({ id: 'c', type: 'home', from: '2026-06-01', to: '2026-06-14' }),
      rec({ id: 'd', type: 'unpaid', status: 'pending', from: '2026-07-01', to: '2026-07-01' }),
      rec({ id: 'e', type: 'annual', status: 'declined', from: '2026-08-01', to: '2026-08-05' }),
    ];
    expect(leaveSummary(list, 2026)).toEqual({ annual: 3, home: 14, medical: 2, unpaid: 0 });
  });

  it('lists upcoming and current non-declined leave sorted by start', () => {
    const list = [
      rec({ id: 'past', from: '2026-11-01', to: '2026-11-02' }),
      rec({ id: 'later', from: '2026-12-20', to: '2026-12-24' }),
      rec({ id: 'now', from: '2026-11-18', to: '2026-11-20' }),
      rec({ id: 'no', status: 'declined', from: '2026-11-25', to: '2026-11-25' }),
      rec({ id: 'cancelled', status: 'cancelled', from: '2026-11-25', to: '2026-11-25' }),
      rec({ id: 'pending', status: 'pending', from: '2026-12-01', to: '2026-12-01' }),
    ];
    expect(upcomingLeave(list, '2026-11-19').map((l) => l.id)).toEqual(['now', 'pending', 'later']);
  });

  it('detects overlap with existing active leave', () => {
    const list = [rec({}), rec({ id: 'x', status: 'declined', from: '2026-12-01', to: '2026-12-03' })];
    expect(overlapsLeave(list, '2026-11-26', '2026-11-28')).toBe(true);
    expect(overlapsLeave(list, '2026-11-20', '2026-11-24')).toBe(true);
    expect(overlapsLeave(list, '2026-11-27', '2026-11-30')).toBe(false);
    expect(overlapsLeave(list, '2026-12-02', '2026-12-02')).toBe(false);
    expect(overlapsLeave(list, '2026-11-24', '2026-11-26', 'l')).toBe(false);
  });
});
