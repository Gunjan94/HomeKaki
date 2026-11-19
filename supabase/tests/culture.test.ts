import { FESTIVALS } from '../../src/features/culture/data/festivals';
import { createTestDb, uid, type TestDb } from './harness';

describe('culture: packs, overrides, festival dates (RLS)', () => {
  let t: TestDb;
  const owner = uid(11);
  const coEmployer = uid(12);
  const family = uid(13);
  const helper = uid(14);
  const viewer = uid(15);
  const otherOwner = uid(16);
  const loner = uid(17);
  let hh: string;
  let other: string;

  const addMember = (user: string, role: string, name: string) =>
    t.admin(`insert into household_members (household_id, user_id, display_name, role) values ($1, $2, $3, $4)`,
      [hh, user, name, role]);

  beforeAll(async () => {
    t = await createTestDb();
    for (const u of [owner, coEmployer, family, helper, viewer, otherOwner, loner]) await t.createUser(u);
    [{ id: hh }] = await t.as<{ id: string }>(owner, `select public.create_household('Tan Family', 'Mei Ling') as id`);
    [{ id: other }] = await t.as<{ id: string }>(otherOwner, `select public.create_household('Lim Family', 'Grace') as id`);
    await addMember(coEmployer, 'coEmployer', 'Wei Jie');
    await addMember(family, 'family', 'Ethan');
    await addMember(helper, 'helper', 'Siti');
    await addMember(viewer, 'viewer', 'Ah Ma');
  });
  afterAll(async () => t?.close());

  it('seeds festival dates identical to the app data', async () => {
    const rows = await t.admin<{ festival_id: string; pack_id: string; date: string; end_date: string | null; confidence: string }>(
      `select festival_id, pack_id, to_char(date, 'YYYY-MM-DD') as date, to_char(end_date, 'YYYY-MM-DD') as end_date, confidence
         from festival_dates order by date, festival_id`);
    const expected = FESTIVALS.map((f) => ({
      festival_id: f.festivalId, pack_id: f.pack, date: f.date, end_date: f.endDate ?? null, confidence: f.confidence,
    })).sort((a, b) => a.date.localeCompare(b.date) || a.festival_id.localeCompare(b.festival_id));
    expect(rows).toEqual(expected);
  });

  it('lets every household member read festival dates, but nobody else', async () => {
    for (const u of [owner, helper, viewer, otherOwner]) {
      const [row] = await t.as<{ n: number }>(u, `select count(*)::int as n from festival_dates`);
      expect(row.n).toBe(FESTIVALS.length);
    }
    expect(await t.as(loner, `select 1 from festival_dates`)).toEqual([]);
    await expect(t.anon(`select 1 from festival_dates`)).rejects.toThrow();
  });

  it('never lets app users change festival dates', async () => {
    await expect(t.as(owner, `insert into festival_dates values ('christmas', 'christian', '2028-12-25', null, 'confirmed')`)).rejects.toThrow();
    await expect(t.as(owner, `update festival_dates set confidence = 'approximate'`)).rejects.toThrow();
  });

  it('lets the owner and co-employer configure packs', async () => {
    expect(await t.as(owner, `insert into culture_packs_enabled (household_id, pack_id, enabled) values ($1, 'chinese', true) returning pack_id`, [hh]))
      .toEqual([{ pack_id: 'chinese' }]);
    expect(await t.as(coEmployer, `insert into culture_packs_enabled (household_id, pack_id, enabled) values ($1, 'christian', true) returning pack_id`, [hh]))
      .toEqual([{ pack_id: 'christian' }]);
    expect(await t.as(coEmployer, `update culture_packs_enabled set enabled = false, updated_by = $2 where household_id = $1 and pack_id = 'christian' returning enabled`, [hh, coEmployer]))
      .toEqual([{ enabled: false }]);
  });

  it('stops helper, family and viewer from configuring', async () => {
    for (const u of [helper, family, viewer]) {
      await expect(t.as(u, `insert into culture_packs_enabled (household_id, pack_id, enabled) values ($1, 'malayMuslim', true)`, [hh])).rejects.toThrow();
      await expect(t.as(u, `insert into culture_pack_items (household_id, item_id, enabled) values ($1, 'cn-altar', false)`, [hh])).rejects.toThrow();
      expect(await t.as(u, `update culture_packs_enabled set enabled = false where household_id = $1 returning pack_id`, [hh])).toEqual([]);
      expect(await t.as(u, `delete from culture_packs_enabled where household_id = $1 returning pack_id`, [hh])).toEqual([]);
    }
  });

  it('lets everyone in the household read the configuration', async () => {
    for (const u of [helper, family, viewer]) {
      const rows = await t.as<{ pack_id: string }>(u, `select pack_id from culture_packs_enabled where household_id = $1 order by pack_id`, [hh]);
      expect(rows).toEqual([{ pack_id: 'chinese' }, { pack_id: 'christian' }]);
    }
  });

  it('stores item overrides with validation', async () => {
    expect(await t.as(owner,
      `insert into culture_pack_items (household_id, item_id, title, title_lang, days_before) values ($1, 'cn-ang-pao', 'Get new notes', 'en', 10) returning days_before`, [hh]))
      .toEqual([{ days_before: 10 }]);
    await expect(t.as(owner, `insert into culture_pack_items (household_id, item_id, days_before) values ($1, 'cn-altar', 61)`, [hh])).rejects.toThrow();
    await expect(t.as(owner, `insert into culture_pack_items (household_id, item_id, title) values ($1, 'cn-altar', 'No language')`, [hh])).rejects.toThrow();
    await expect(t.as(owner, `insert into culture_pack_items (household_id, item_id, enabled, updated_by) values ($1, 'cn-altar', false, $2)`, [hh, coEmployer])).rejects.toThrow();
    const rows = await t.as<{ title: string }>(helper, `select title from culture_pack_items where household_id = $1`, [hh]);
    expect(rows).toEqual([{ title: 'Get new notes' }]);
  });

  it('isolates households from each other', async () => {
    expect(await t.as(otherOwner, `select * from culture_packs_enabled`)).toEqual([]);
    expect(await t.as(otherOwner, `select * from culture_pack_items`)).toEqual([]);
    await expect(t.as(otherOwner, `insert into culture_packs_enabled (household_id, pack_id, enabled) values ($1, 'indianHindu', true)`, [hh])).rejects.toThrow();
    expect(await t.as(otherOwner, `delete from culture_pack_items where household_id = $1 returning item_id`, [hh])).toEqual([]);
    expect(await t.as(otherOwner, `insert into culture_packs_enabled (household_id, pack_id, enabled) values ($1, 'indianHindu', true) returning pack_id`, [other]))
      .toEqual([{ pack_id: 'indianHindu' }]);
    expect(await t.as(owner, `select pack_id from culture_packs_enabled where household_id = $1`, [other])).toEqual([]);
  });

  it('lets an employer remove an override to restore the template', async () => {
    expect(await t.as(coEmployer, `delete from culture_pack_items where household_id = $1 and item_id = 'cn-ang-pao' returning item_id`, [hh]))
      .toEqual([{ item_id: 'cn-ang-pao' }]);
  });
});
