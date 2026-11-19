import { sortTodayItems, type TodayItem } from '@/core/today/types';

const item = (p: Partial<TodayItem> & { id: string }): TodayItem => ({ source: 'tasks', icon: '•', title: p.id, status: 'todo', ...p });

describe('sortTodayItems', () => {
  it('puts urgent first, then timed by time, then anytime, done last', () => {
    const sorted = sortTodayItems([
      item({ id: 'anytime' }),
      item({ id: 'done', time: '07:00', status: 'done' }),
      item({ id: 'late', time: '18:00' }),
      item({ id: 'early', time: '08:00' }),
      item({ id: 'urgent', urgent: true }),
    ]).map((i) => i.id);
    expect(sorted).toEqual(['urgent', 'early', 'late', 'anytime', 'done']);
  });
  it('does not mutate its input', () => {
    const input = [item({ id: 'b' }), item({ id: 'a' })];
    sortTodayItems(input);
    expect(input.map((i) => i.id)).toEqual(['b', 'a']);
  });
});
