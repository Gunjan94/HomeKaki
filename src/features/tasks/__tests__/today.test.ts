import { DEMO_IDS, seedMembers } from '@/core/demo/household-seed';
import type { Task } from '../domain/types';
import { buildTodayItems, taskHref, todayStatus } from '../today';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const task = (over: Partial<Task>): Task => ({
  id: 't', title: 'Sweep', lang: 'en', icon: '🧹', repeat: { kind: 'daily' }, startDateKey: '2026-11-01', durationMin: 30, steps: [],
  proofRequired: false, createdBy: DEMO_IDS.owner, createdAt: '', urgent: false, source: 'manual', ...over,
});

const args = (tasks: Task[], extra: Partial<Parameters<typeof buildTodayItems>[0]> = {}) => ({
  data: { tasks, exceptions: [], completions: [], stepChecks: {} },
  dateKey: '2026-11-19',
  helperOff: false,
  role: 'helper' as const,
  memberId: DEMO_IDS.helper,
  members: seedMembers(),
  stepsLabel: (d: number, n: number) => `${d}/${n}`,
  onComplete: jest.fn(),
  onNeedsProof: jest.fn(),
  ...extra,
});

describe('today items', () => {
  it('maps statuses', () => {
    expect(todayStatus(undefined)).toBe('todo');
    expect(todayStatus('done')).toBe('done');
    expect(todayStatus('cantDo')).toBe('cantDo');
    expect(todayStatus('needItem')).toBe('needHelp');
    expect(taskHref('a', '2026-11-19')).toBe('/tasks/a?date=2026-11-19');
  });

  it('builds an item per occurrence with requester, time and steps', () => {
    const a = args([task({ time: '09:00', steps: [{ id: 's1', text: 'x' }, { id: 's2', text: 'y' }] })], {
      data: { tasks: [task({ time: '09:00', steps: [{ id: 's1', text: 'x' }, { id: 's2', text: 'y' }] })], exceptions: [], completions: [], stepChecks: { 't@2026-11-19': ['s1'] } },
    });
    const [item] = buildTodayItems(a);
    expect(item).toMatchObject({
      id: 'task:t@2026-11-19', source: 'tasks', title: 'Sweep', titleLang: 'en', time: '09:00', status: 'todo',
      requestedBy: 'Mei Ling (Mum)', href: '/tasks/t?date=2026-11-19', subtitle: '1/2',
    });
    item.onComplete?.();
    expect(a.onComplete).toHaveBeenCalledWith('t', '2026-11-19', DEMO_IDS.helper);
  });

  it('sends proof-required tasks to the detail screen instead of completing', () => {
    const a = args([task({ proofRequired: true })]);
    buildTodayItems(a)[0].onComplete?.();
    expect(a.onComplete).not.toHaveBeenCalled();
    expect(a.onNeedsProof).toHaveBeenCalledWith('/tasks/t?date=2026-11-19');
  });

  it('has no one-tap complete for roles that cannot complete', () => {
    expect(buildTodayItems(args([task({})], { role: 'viewer' }))[0].onComplete).toBeUndefined();
    expect(buildTodayItems(args([task({})], { memberId: null }))[0].onComplete).toBeUndefined();
  });

  it('shows only urgent items on the helper day off (B12)', () => {
    const items = buildTodayItems(args([task({ id: 'a' }), task({ id: 'b', urgent: true })], { helperOff: true }));
    expect(items.map((i) => i.id)).toEqual(['task:b@2026-11-19']);
  });

  it('reflects completions', () => {
    const a = args([task({})]);
    const items = buildTodayItems({
      ...a,
      data: { ...a.data, completions: [{ occurrenceKey: 't@2026-11-19', taskId: 't', dateKey: '2026-11-19', status: 'done', by: 'h', at: '' }] },
    });
    expect(items[0].status).toBe('done');
  });
});
