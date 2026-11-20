import type { TodayItem } from '@/core/today/types';
import { careCards, dayProgress, hhmm } from '../care-strip';

const item = (p: Partial<TodayItem> & Pick<TodayItem, 'id'>): TodayItem => ({
  source: 'careElderly', icon: '', title: 'Item', status: 'todo', ...p,
});

const AH_MA = { kind: 'elderly', id: 'e1', name: 'Ah Ma' } as const;
const MAX = { kind: 'pet', id: 'p1', name: 'Max' } as const;

describe('careCards', () => {
  it('matches items by detail route or by name, per kind', () => {
    const items = [
      item({ id: 'a', href: '/care-elderly/e1/meds', time: '08:00', status: 'done' }),
      item({ id: 'b', title: 'Walk with Ah Ma', time: '16:30' }),
      item({ id: 'c', source: 'carePet', href: '/care-pet/schedule', title: 'Feed Max', time: '07:00', status: 'done' }),
      item({ id: 'd', source: 'tasks', title: 'Ah Ma laundry' }),
    ];
    const [ma, max] = careCards([AH_MA, MAX], items, '09:00');
    expect(ma).toMatchObject({ href: '/care-elderly/e1', state: 'next', done: 1, total: 2, alerts: 0, next: { title: 'Walk with Ah Ma', time: '16:30' } });
    expect(max).toMatchObject({ href: '/care-pet/p1', state: 'done', done: 1, total: 1 });
  });

  it('flags urgent or stuck items, and is idle with nothing today', () => {
    const items = [item({ id: 'a', href: '/care-elderly/e1', status: 'cantDo' }), item({ id: 'b', href: '/care-elderly/e1', urgent: true })];
    expect(careCards([AH_MA], items, '09:00')[0]).toMatchObject({ state: 'alert', alerts: 2 });
    expect(careCards([MAX], items, '09:00')[0]).toMatchObject({ state: 'idle', total: 0, next: undefined });
  });

  it('falls back to the earliest open item when everything is past due', () => {
    const items = [item({ id: 'a', href: '/care-elderly/e1', time: '08:00' }), item({ id: 'b', href: '/care-elderly/e1', time: '07:00' })];
    expect(careCards([AH_MA], items, '20:00')[0].next).toEqual({ title: 'Item', time: '07:00' });
  });
});

describe('dayProgress', () => {
  it('counts done, late and can\'t-do and finds what is on now', () => {
    const items = [
      item({ id: 'a', status: 'done', time: '07:00' }),
      item({ id: 'b', time: '08:00' }),
      item({ id: 'c', status: 'needHelp' }),
      item({ id: 'd', time: '10:00', title: 'Next' }),
    ];
    const p = dayProgress(items, '09:00');
    expect(p).toMatchObject({ done: 1, total: 4, late: 1, cant: 1 });
    expect(p.now?.title).toBe('Next');
    expect(dayProgress([item({ id: 'x', time: '06:00' })], '09:00').now?.id).toBe('x');
  });

  it('formats HH:mm', () => {
    expect(hhmm(new Date(2026, 0, 1, 7, 5))).toBe('07:05');
  });
});
