import { createTestDb, uid, type TestDb } from './harness';

describe('shopping & petty cash (RLS)', () => {
  let t: TestDb;
  const owner = uid(11);
  const coEmployer = uid(12);
  const family = uid(13);
  const helper = uid(14);
  const viewer = uid(15);
  const strangerOwner = uid(16);
  const strangerHelper = uid(17);
  let hh: string;
  let other: string;
  let otherTrip: string;

  const addMember = (household: string, user: string, role: string) =>
    t.admin(`insert into household_members (household_id, user_id, display_name, role) values ($1, $2, $3, $4)`, [household, user, role, role]);

  beforeAll(async () => {
    t = await createTestDb();
    for (const u of [owner, coEmployer, family, helper, viewer, strangerOwner, strangerHelper]) await t.createUser(u);
    [{ id: hh }] = await t.as<{ id: string }>(owner, `select public.create_household('Tan Family', 'Mei Ling') as id`);
    [{ id: other }] = await t.as<{ id: string }>(strangerOwner, `select public.create_household('Lim Family', 'Lim') as id`);
    await addMember(hh, coEmployer, 'coEmployer');
    await addMember(hh, family, 'family');
    await addMember(hh, helper, 'helper');
    await addMember(hh, viewer, 'viewer');
    await addMember(other, strangerHelper, 'helper');
    [{ id: otherTrip }] = await t.as<{ id: string }>(strangerHelper,
      `insert into shopping_trips (household_id, shop) values ($1, 'giant') returning id`, [other]);
  });
  afterAll(async () => t?.close());

  const addItem = (user: string, name: string, household = hh) =>
    t.as<{ id: string }>(user, `insert into shopping_items (household_id, name, category) values ($1, $2, 'vegetables') returning id`, [household, name]);

  describe('shopping list (D1–D7)', () => {
    it('lets the helper and family add items; viewers cannot', async () => {
      expect(await addItem(helper, 'Kangkong')).toHaveLength(1);
      expect(await addItem(family, 'Eggs')).toHaveLength(1);
      await expect(addItem(viewer, 'Cake')).rejects.toThrow(/row-level security/);
      const rows = await t.as<{ name: string }>(viewer, 'select name from shopping_items order by name');
      expect(rows.map((r) => r.name)).toEqual(['Eggs', 'Kangkong']);
    });

    it('validates categories, shops, units and diet badges', async () => {
      await expect(t.as(helper, `insert into shopping_items (household_id, name, shop) values ($1, 'x', 'tesco')`, [hh])).rejects.toThrow();
      await expect(t.as(helper, `insert into shopping_items (household_id, name, diet) values ($1, 'x', '{keto}')`, [hh])).rejects.toThrow();
      await expect(t.as(helper, `insert into shopping_items (household_id, name, unit) values ($1, 'x', 'ton')`, [hh])).rejects.toThrow();
      const [row] = await t.as<{ diet: string[] }>(helper,
        `insert into shopping_items (household_id, name, shop, unit, diet) values ($1, 'Chicken', 'wetMarket', 'kg', '{halal,noPork}') returning diet`, [hh]);
      expect(row.diet).toEqual(['halal', 'noPork']);
    });

    it('isolates households: strangers cannot read or write', async () => {
      expect(await t.as(strangerOwner, 'select id from shopping_items where household_id = $1', [hh])).toEqual([]);
      await expect(addItem(strangerOwner, 'Hack')).rejects.toThrow(/row-level security/);
      const updated = await t.as(strangerOwner, `update shopping_items set name = 'x' where household_id = $1 returning id`, [hh]);
      expect(updated).toEqual([]);
      const deleted = await t.as(strangerHelper, `delete from shopping_items where household_id = $1 returning id`, [hh]);
      expect(deleted).toEqual([]);
    });

    it('helper checks off; the guard stamps who and blocks moving rows', async () => {
      const [{ id }] = await addItem(family, 'Bok choy');
      const [row] = await t.as<{ checked_by: string; household_id: string }>(helper,
        `update shopping_items set checked = true, household_id = $2 where id = $1 returning checked_by, household_id`, [id, other]);
      expect(row).toEqual({ checked_by: helper, household_id: hh });
      expect(await t.as(viewer, `update shopping_items set checked = false where id = $1 returning id`, [id])).toEqual([]);
    });

    it('D4: helper asks a substitution question, only family can answer', async () => {
      const [{ id }] = await addItem(owner, 'Salmon');
      const [asked] = await t.as<{ sub_asked_by: string }>(helper,
        `update shopping_items set sub_question = 'Salmon habis?', sub_question_lang = 'id' where id = $1 returning sub_asked_by`, [id]);
      expect(asked.sub_asked_by).toBe(helper);
      await expect(t.as(helper, `update shopping_items set sub_answer = 'Beli saja' where id = $1`, [id])).rejects.toThrow(/only family/);
      const [answered] = await t.as<{ sub_answered_by: string }>(family,
        `update shopping_items set sub_answer = 'Buy sea bass', sub_answer_lang = 'en' where id = $1 returning sub_answered_by`, [id]);
      expect(answered.sub_answered_by).toBe(family);
    });

    it('stamps checked / asked / answered on insert and never trusts a forged family answer', async () => {
      const [forged] = await t.as<Record<string, unknown>>(helper,
        `insert into shopping_items (household_id, name, checked, checked_by, sub_question, sub_asked_by, sub_answer, sub_answer_lang, sub_answered_by, sub_answered_at)
         values ($1, 'Durian', true, $2, 'Which one?', $2, 'Buy any', 'en', $2, now())
         returning checked_by, checked_at is not null as checked_stamped, sub_asked_by, sub_answer, sub_answered_by, sub_answered_at`, [hh, owner]);
      expect(forged).toEqual({ checked_by: helper, checked_stamped: true, sub_asked_by: helper, sub_answer: null, sub_answered_by: null, sub_answered_at: null });
      const [plain] = await t.as<Record<string, unknown>>(helper,
        `insert into shopping_items (household_id, name, checked_by, sub_asked_by) values ($1, 'Lime', $2, $2) returning checked_by, sub_asked_by`, [hh, owner]);
      expect(plain).toEqual({ checked_by: null, sub_asked_by: null });
      const [fam] = await t.as<{ sub_answered_by: string }>(family,
        `insert into shopping_items (household_id, name, sub_question, sub_answer, sub_answered_by) values ($1, 'Mango', 'Ripe?', 'Yes', $2) returning sub_answered_by`, [hh, owner]);
      expect(fam.sub_answered_by).toBe(family);
    });

    it('keeps stamp columns when the client rewrites them without changing what they stamp', async () => {
      const [{ id }] = await addItem(family, 'Tofu');
      await t.as(helper, `update shopping_items set checked = true where id = $1`, [id]);
      const [row] = await t.as<Record<string, unknown>>(family,
        `update shopping_items set name = 'Silken tofu', checked_by = $2, sub_asked_by = $2, sub_answered_by = $2, sub_answered_at = now()
         where id = $1 returning checked_by, sub_asked_by, sub_answered_by, sub_answered_at`, [id, owner]);
      expect(row).toEqual({ checked_by: helper, sub_asked_by: null, sub_answered_by: null, sub_answered_at: null });
    });

    it('limits how many item names a trip records', async () => {
      await expect(t.as(helper, `insert into shopping_trips (household_id, item_names) values ($1, array_fill('x'::text, array[201]))`, [hh]))
        .rejects.toThrow(/check constraint/);
    });

    it('D5: helper sets pantry levels; viewers and strangers cannot', async () => {
      const [{ id }] = await t.as<{ id: string }>(owner, `insert into pantry_items (household_id, name, category) values ($1, 'Rice', 'dryGoods') returning id`, [hh]);
      expect(await t.as(helper, `update pantry_items set level = 'low' where id = $1 returning level`, [id])).toEqual([{ level: 'low' }]);
      expect(await t.as(viewer, `update pantry_items set level = 'full' where id = $1 returning level`, [id])).toEqual([]);
      expect(await t.as(strangerOwner, `select id from pantry_items`)).toEqual([]);
      await expect(t.as(helper, `update pantry_items set level = 'empty' where id = $1`, [id])).rejects.toThrow();
      const [linked] = await t.as<{ pantry_item_id: string }>(helper,
        `insert into shopping_items (household_id, name, source, pantry_item_id) values ($1, 'Rice', 'pantry', $2) returning pantry_item_id`, [hh, id]);
      expect(linked.pantry_item_id).toBe(id);
    });

    it('cannot link to a trip from another household', async () => {
      await expect(t.as(helper, `insert into shopping_items (household_id, name, trip_id) values ($1, 'x', $2)`, [hh, otherTrip])).rejects.toThrow(/foreign key/);
    });
  });

  describe('petty cash (E1–E3)', () => {
    let tripId: string;
    let spendId: string;

    beforeAll(async () => {
      [{ id: tripId }] = await t.as<{ id: string }>(helper, `insert into shopping_trips (household_id, shop) values ($1, 'wetMarket') returning id`, [hh]);
    });

    it('employers top up; helper, family and viewer cannot', async () => {
      const ins = (user: string) => t.as(user,
        `insert into petty_cash_topups (household_id, amount_cents, status, completed_by, completed_at) values ($1, 20000, 'completed', $2, now()) returning id`, [hh, user]);
      expect(await ins(owner)).toHaveLength(1);
      expect(await ins(coEmployer)).toHaveLength(1);
      for (const u of [helper, family, viewer, strangerOwner]) await expect(ins(u)).rejects.toThrow(/row-level security/);
    });

    it('an employer top-up cannot claim the helper requested it', async () => {
      await expect(t.as(owner,
        `insert into petty_cash_topups (household_id, amount_cents, status, requested_by, requested_at, completed_by, completed_at)
         values ($1, 100, 'completed', $2, now(), $3, now())`, [hh, helper, owner])).rejects.toThrow(/row-level security/);
    });

    it('helper requests a top-up and an employer settles it', async () => {
      const [{ id }] = await t.as<{ id: string }>(helper,
        `insert into petty_cash_topups (household_id, amount_cents, status, reason, reason_lang, requested_by, requested_at)
         values ($1, 5000, 'requested', 'Pasar', 'id', $2, now()) returning id`, [hh, helper]);
      expect(await t.as(helper, `update petty_cash_topups set status = 'completed', completed_by = $2, completed_at = now() where id = $1 returning id`, [id, helper])).toEqual([]);
      expect(await t.as(family, `update petty_cash_topups set status = 'completed', completed_by = $2, completed_at = now() where id = $1 returning id`, [id, family])).toEqual([]);
      expect(await t.as(owner, `update petty_cash_topups set status = 'completed', completed_by = $2, completed_at = now() where id = $1 returning status`, [id, owner]))
        .toEqual([{ status: 'completed' }]);
      await expect(t.as(owner, `update petty_cash_topups set amount_cents = 1 where id = $1`, [id])).rejects.toThrow(/permission denied/);
    });

    it('helper records a pending spend with receipt and trip; others cannot', async () => {
      const [row] = await t.as<{ id: string; status: string }>(helper,
        `insert into petty_cash_spends (household_id, amount_cents, note, note_lang, receipt_url, trip_id) values ($1, 1860, 'Ikan, sayur', 'id', 'receipts/1.jpg', $2) returning id, status`,
        [hh, tripId]);
      spendId = row.id;
      expect(row.status).toBe('pending');
      for (const u of [owner, family, viewer]) {
        await expect(t.as(u, `insert into petty_cash_spends (household_id, amount_cents, note) values ($1, 100, 'x')`, [hh])).rejects.toThrow(/row-level security/);
      }
      await expect(t.as(helper, `insert into petty_cash_spends (household_id, amount_cents, note, status, reviewed_by) values ($1, 100, 'x', 'approved', $2)`, [hh, helper]))
        .rejects.toThrow(/row-level security/);
      await expect(t.as(helper, `insert into petty_cash_spends (household_id, amount_cents, note) values ($1, 0, 'x')`, [hh])).rejects.toThrow(/check constraint/);
      await expect(t.as(helper, `insert into petty_cash_spends (household_id, amount_cents, note, trip_id) values ($1, 100, 'x', $2)`, [hh, otherTrip])).rejects.toThrow(/foreign key/);
      await expect(t.as(strangerHelper, `insert into petty_cash_spends (household_id, amount_cents, note) values ($1, 100, 'x')`, [hh])).rejects.toThrow(/row-level security/);
    });

    it('only employers approve; helper and family cannot; amounts are immutable', async () => {
      const approve = (user: string) => t.as(user,
        `update petty_cash_spends set status = 'approved', reviewed_by = $2, reviewed_at = now() where id = $1 returning status`, [spendId, user]);
      expect(await approve(helper)).toEqual([]);
      expect(await approve(family)).toEqual([]);
      expect(await approve(strangerOwner)).toEqual([]);
      await expect(t.as(helper, `update petty_cash_spends set amount_cents = 1 where id = $1`, [spendId])).rejects.toThrow(/permission denied/);
      expect(await approve(coEmployer)).toEqual([{ status: 'approved' }]);
      expect(await approve(owner)).toEqual([]);
    });

    it('everyone in the household sees the same balance; strangers see nothing', async () => {
      const expected = 20000 + 20000 + 5000 - 1860;
      for (const u of [owner, helper, viewer]) {
        const rows = await t.as<{ balance_cents: string }>(u, 'select balance_cents from petty_cash_balances where household_id = $1', [hh]);
        expect(Number(rows[0].balance_cents)).toBe(expected);
      }
      expect(await t.as(strangerOwner, 'select * from petty_cash_balances where household_id = $1', [hh])).toEqual([]);
      expect(await t.as(strangerOwner, 'select id from petty_cash_spends')).toEqual([]);
      expect(await t.as(strangerOwner, 'select id from petty_cash_topups where household_id = $1', [hh])).toEqual([]);
      await expect(t.anon('select id from petty_cash_spends')).rejects.toThrow();
    });
  });
});
