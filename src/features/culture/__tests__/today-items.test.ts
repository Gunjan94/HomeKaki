import { buildTodayItems } from '../domain/today-items';
import type { Translate } from '../domain/types';

const t: Translate = (key, opts) => (opts ? `${key}:${JSON.stringify(opts)}` : key);
const build = (today: string, packs: Parameters<typeof buildTodayItems>[0]['packs'], extra: Partial<Parameters<typeof buildTodayItems>[0]> = {}) =>
  buildTodayItems({ today, packs, overrides: {}, accepted: {}, t, ...extra });

describe('culture Today items', () => {
  it('shows a non-completable "do not sweep" reminder on CNY day 1 and 2', () => {
    for (const day of ['2027-02-06', '2027-02-07']) {
      const sweep = build(day, ['chinese']).find((i) => i.id.startsWith('culture-cn-no-sweep'));
      expect(sweep).toMatchObject({ source: 'culture', title: 'items.cn-no-sweep.title', status: 'todo' });
      expect(sweep?.onComplete).toBeUndefined();
      expect(sweep?.subtitle).toBe(day === '2027-02-06' ? 'festivals.cnyDay1.name' : 'festivals.cnyDay2.name');
    }
    expect(build('2027-02-08', ['chinese']).some((i) => i.id.startsWith('culture-cn-no-sweep'))).toBe(false);
  });

  it('announces a festival that falls today', () => {
    const items = build('2026-12-22', ['chinese']);
    expect(items.find((i) => i.id === 'culture-today-dongzhi-2026-12-22')).toMatchObject({
      title: 'today.isToday:{"name":"festivals.dongzhi.name"}', href: '/culture/festival/dongzhi-2026-12-22',
    });
  });

  it('suggests prep that is due today and not yet accepted', () => {
    const items = build('2026-12-20', ['chinese']);
    const prep = items.find((i) => i.id === 'culture-prep-cn-tangyuan-ingredients-dongzhi-2026-12-22');
    expect(prep).toMatchObject({ title: 'items.cn-tangyuan-ingredients.title', icon: '🛒' });
    expect(prep?.subtitle).toBe('today.prepFor:{"name":"festivals.dongzhi.name","when":"today.inDays:{\\"days\\":2}"}');
    const accepted = build('2026-12-20', ['chinese'], { accepted: { 'cn-tangyuan-ingredients@dongzhi-2026-12-22': { ids: ['s1'] } } });
    expect(accepted.some((i) => i.id.startsWith('culture-prep-cn-tangyuan-ingredients'))).toBe(false);
  });

  it('respects disabled items and custom titles', () => {
    const off = build('2027-02-06', ['chinese'], { overrides: { 'cn-no-sweep': { enabled: false } } });
    expect(off.some((i) => i.id.startsWith('culture-cn-no-sweep'))).toBe(false);
    const custom = build('2027-02-06', ['chinese'], { overrides: { 'cn-no-sweep': { title: { text: 'Jangan menyapu', lang: 'id' } } } });
    expect(custom.find((i) => i.id.startsWith('culture-cn-no-sweep'))).toMatchObject({ title: 'Jangan menyapu', titleLang: 'id' });
  });

  it('shows period guidance on every day of the period', () => {
    const items = build('2026-08-20', ['chinese']);
    expect(items.some((i) => i.id === 'culture-cn-ghost-etiquette-hungryGhost-2026-08-13')).toBe(true);
  });

  it('lists festivals in the coming week, or the next one further out', () => {
    const soon = build('2026-11-19', ['chinese']);
    expect(soon.find((i) => i.id === 'culture-upcoming-lunarFifteenth-2026-11-23')?.title)
      .toBe('today.upcoming:{"name":"festivals.lunarFifteenth.name","when":"today.inDays:{\\"days\\":4}"}');
    const far = build('2026-11-19', ['christian']);
    expect(far.map((i) => i.id)).toEqual(['culture-upcoming-christmas-2026-12-25']);
    const tomorrow = build('2026-12-24', ['christian']).find((i) => i.id === 'culture-upcoming-christmas-2026-12-25');
    expect(tomorrow?.title).toBe('today.upcoming:{"name":"festivals.christmas.name","when":"today.tomorrow"}');
  });

  it('returns nothing when no pack is enabled', () => {
    expect(build('2027-02-06', [])).toEqual([]);
  });
});
