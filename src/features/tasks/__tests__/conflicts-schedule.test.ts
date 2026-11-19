import { findConflicts, type ConflictCandidate } from '../domain/conflicts';
import { inQuietHours, liveStatus, shouldNudge, visibleOnDay, type NudgeContext } from '../domain/schedule';

const c = (id: string, createdBy: string, time: string | undefined, repeat: ConflictCandidate['repeat'] = { kind: 'daily' }, durationMin = 30): ConflictCandidate => ({
  id, createdBy, time, repeat, durationMin, startDateKey: '2026-11-01',
});

describe('findConflicts (B10)', () => {
  it('flags overlapping slots by different creators on the same date', () => {
    const hints = findConflicts(c('new', 'mum', '18:00'), [c('walk', 'dad', '18:15')], [], '2026-11-19', 2);
    expect(hints).toEqual([
      { dateKey: '2026-11-19', otherTaskId: 'walk', otherCreatedBy: 'dad', otherTime: '18:15' },
      { dateKey: '2026-11-20', otherTaskId: 'walk', otherCreatedBy: 'dad', otherTime: '18:15' },
    ]);
  });
  it('ignores same creator, anytime tasks, itself and back-to-back slots', () => {
    const others = [c('a', 'mum', '18:00'), c('b', 'dad', undefined), c('new', 'dad', '18:00'), c('d', 'dad', '18:30')];
    expect(findConflicts(c('new', 'mum', '18:00'), others, [], '2026-11-19', 3)).toEqual([]);
    expect(findConflicts(c('new', 'mum', undefined), others, [], '2026-11-19', 3)).toEqual([]);
  });
  it('only on dates both occur, honouring reschedules', () => {
    const thu = c('thu', 'dad', '10:00', { kind: 'weekly', daysOfWeek: [4] });
    const once = c('new', 'mum', '10:10', { kind: 'once', dateKey: '2026-11-21' });
    expect(findConflicts(once, [thu], [], '2026-11-19', 7)).toEqual([]);
    const moved = [{ taskId: 'thu', originalDateKey: '2026-11-19', kind: 'move' as const, toDateKey: '2026-11-21' }];
    expect(findConflicts(once, [thu], moved, '2026-11-19', 7).map((h) => h.dateKey)).toEqual(['2026-11-21']);
  });
  it('uses durations for overlap', () => {
    expect(findConflicts(c('new', 'mum', '09:00', { kind: 'daily' }, 90), [c('x', 'dad', '10:00')], [], '2026-11-19', 1)).toHaveLength(1);
  });
});

describe('quiet hours', () => {
  const q = { start: '22:00', end: '06:30' };
  it('wraps past midnight', () => {
    expect(inQuietHours('23:00', q)).toBe(true);
    expect(inQuietHours('03:00', q)).toBe(true);
    expect(inQuietHours('06:30', q)).toBe(false);
    expect(inQuietHours('12:00', q)).toBe(false);
  });
  it('handles same-day windows and missing/empty windows', () => {
    expect(inQuietHours('13:30', { start: '13:00', end: '14:00' })).toBe(true);
    expect(inQuietHours('14:00', { start: '13:00', end: '14:00' })).toBe(false);
    expect(inQuietHours('13:30', undefined)).toBe(false);
    expect(inQuietHours('13:30', { start: '13:00', end: '13:00' })).toBe(false);
  });
});

describe('shouldNudge (B9/B12)', () => {
  const ctx = (h: number, m: number, extra: Partial<NudgeContext> = {}): NudgeContext => ({
    now: new Date(2026, 10, 19, h, m), todayKey: '2026-11-19', helperOff: false, quietHours: { start: '22:00', end: '06:30' }, ...extra,
  });
  const occ = { dateKey: '2026-11-19', time: '09:00', urgent: false, responded: false, alreadyNudged: false };
  it('only after the due time plus grace, within the window', () => {
    expect(shouldNudge(occ, ctx(9, 10))).toBe(false);
    expect(shouldNudge(occ, ctx(9, 15))).toBe(true);
    expect(shouldNudge(occ, ctx(12, 0))).toBe(true);
    expect(shouldNudge(occ, ctx(12, 1))).toBe(false);
  });
  it('never for anytime, answered, already nudged or other-day items', () => {
    expect(shouldNudge({ ...occ, time: undefined }, ctx(10, 0))).toBe(false);
    expect(shouldNudge({ ...occ, responded: true }, ctx(10, 0))).toBe(false);
    expect(shouldNudge({ ...occ, alreadyNudged: true }, ctx(10, 0))).toBe(false);
    expect(shouldNudge({ ...occ, dateKey: '2026-11-18' }, ctx(10, 0))).toBe(false);
  });
  it('respects rest days unless urgent, and quiet hours always', () => {
    expect(shouldNudge(occ, ctx(10, 0, { helperOff: true }))).toBe(false);
    expect(shouldNudge({ ...occ, urgent: true }, ctx(10, 0, { helperOff: true }))).toBe(true);
    expect(shouldNudge({ ...occ, time: '21:50' }, ctx(22, 10))).toBe(false);
  });
  it('visibleOnDay keeps only urgent items on a day off', () => {
    const items = [{ id: 'a', urgent: true }, { id: 'b' }];
    expect(visibleOnDay(items, true)).toEqual([{ id: 'a', urgent: true }]);
    expect(visibleOnDay(items, false)).toBe(items);
  });
});

describe('liveStatus (B9)', () => {
  const now = new Date(2026, 10, 19, 10, 0);
  it('prefers the response, then flags late timed items', () => {
    expect(liveStatus('cantDo', { dateKey: '2026-11-19', time: '09:00' }, now, '2026-11-19')).toBe('cantDo');
    expect(liveStatus(undefined, { dateKey: '2026-11-19', time: '09:00' }, now, '2026-11-19')).toBe('notStarted');
    expect(liveStatus(undefined, { dateKey: '2026-11-19', time: '09:50' }, now, '2026-11-19')).toBe('upcoming');
    expect(liveStatus(undefined, { dateKey: '2026-11-19' }, now, '2026-11-19')).toBe('upcoming');
    expect(liveStatus(undefined, { dateKey: '2026-11-18' }, now, '2026-11-19')).toBe('notStarted');
    expect(liveStatus(undefined, { dateKey: '2026-11-20', time: '01:00' }, now, '2026-11-19')).toBe('upcoming');
  });
});
