import { createTestDb, uid, type TestDb } from './harness';

describe('care-child (RLS)', () => {
  let t: TestDb;
  const owner = uid(11);
  const helper = uid(12);
  const viewer = uid(13);
  const outsider = uid(14);
  let hh: string;
  let otherHh: string;
  let child: string;
  let baby: string;

  const join = async (user: string, role: string, name: string) => {
    const [inv] = await t.as<{ token: string }>(owner,
      `insert into household_invites (household_id, role, display_name, created_by) values ($1, $2, $3, $4) returning token`,
      [hh, role, name, owner]);
    await t.as(user, 'select public.accept_invite($1)', [inv.token]);
  };

  beforeAll(async () => {
    t = await createTestDb();
    for (const u of [owner, helper, viewer, outsider]) await t.createUser(u);
    [{ id: hh }] = await t.as<{ id: string }>(owner, `select public.create_household('Tan Family', 'Mei Ling') as id`);
    [{ id: otherHh }] = await t.as<{ id: string }>(outsider, `select public.create_household('Lim Family', 'Kelvin') as id`);
    await join(helper, 'helper', 'Siti');
    await join(viewer, 'viewer', 'Ah Ma');
    [{ id: child }] = await t.as<{ id: string }>(owner,
      `insert into child_profiles (household_id, name, date_of_birth, allergies) values ($1, 'Chloe', '2019-03-14', '{Peanut}') returning id`, [hh]);
    [{ id: baby }] = await t.as<{ id: string }>(owner,
      `insert into child_profiles (household_id, name, date_of_birth, daily_notes_enabled) values ($1, 'Lucas', '2026-02-01', false) returning id`, [hh]);
    await t.as(owner,
      `insert into pickup_authorizations (household_id, child_id, name, relationship, phone) values ($1, $2, 'Grace Tan', 'Aunt', '+65 9000 1111')`,
      [hh, child]);
  });
  afterAll(async () => t?.close());

  describe('household isolation', () => {
    it('hides every child table from other households and anon', async () => {
      for (const table of ['child_profiles', 'pickup_authorizations', 'child_timetable', 'child_checkins', 'baby_logs', 'child_daily_notes']) {
        expect(await t.as(outsider, `select id from ${table}`)).toEqual([]);
      }
      await expect(t.anon('select id from child_profiles')).rejects.toThrow();
    });

    it('stops an outsider writing into the household', async () => {
      await expect(t.as(outsider, `insert into child_checkins (household_id, child_id, kind) values ($1, $2, 'pickedUp')`, [hh, child]))
        .rejects.toThrow(/row-level security/);
      expect(await t.as(outsider, `update child_profiles set name = 'X' where id = $1 returning id`, [child])).toEqual([]);
    });

    it('does not reveal a child\'s pick-up list or note switch to outsiders', async () => {
      expect(await t.as(outsider, `select public.child_pickup_allowed($1, 'Grace Tan') as ok`, [child])).toEqual([{ ok: false }]);
      expect(await t.as(outsider, 'select public.child_daily_notes_enabled($1) as ok', [child])).toEqual([{ ok: false }]);
      expect(await t.as(helper, `select public.child_pickup_allowed($1, 'Grace Tan') as ok`, [child])).toEqual([{ ok: true }]);
      expect(await t.as(helper, 'select public.child_daily_notes_enabled($1) as ok', [child])).toEqual([{ ok: true }]);
    });

    it('cannot link a check-in to another household\'s timetable entry', async () => {
      const [{ id: otherChild }] = await t.as<{ id: string }>(outsider,
        `insert into child_profiles (household_id, name, date_of_birth) values ($1, 'Ryan', '2018-05-05') returning id`, [otherHh]);
      const [{ id: otherEntry }] = await t.as<{ id: string }>(outsider,
        `insert into child_timetable (household_id, child_id, kind, days_of_week, starts_at) values ($1, $2, 'pickUp', '{1}', '13:30') returning id`,
        [otherHh, otherChild]);
      await expect(t.as(helper, `insert into child_checkins (household_id, child_id, kind, timetable_id) values ($1, $2, 'droppedOff', $3)`, [hh, child, otherEntry]))
        .rejects.toThrow(/foreign key/);
    });

    it('pins search_path on the appointment guard', async () => {
      const [row] = await t.admin<{ proconfig: string[] | null }>(`select proconfig from pg_proc where proname = 'child_appointments_guard'`);
      expect(row.proconfig).toContain('search_path=public');
    });

    it('cannot attach another household\'s child to your own household', async () => {
      await expect(t.as(outsider,
        `insert into child_timetable (household_id, child_id, kind, days_of_week, starts_at) values ($1, $2, 'pickUp', '{1}', '13:30')`,
        [otherHh, child])).rejects.toThrow(/foreign key/);
    });
  });

  describe('employer-only configuration (MC1, MC2, MC5, MC8)', () => {
    it('lets every member read the profile and pick-up allow-list', async () => {
      for (const u of [helper, viewer]) {
        expect(await t.as<{ name: string }>(u, 'select name from child_profiles order by name')).toEqual([{ name: 'Chloe' }, { name: 'Lucas' }]);
        expect(await t.as<{ name: string }>(u, 'select name from pickup_authorizations')).toEqual([{ name: 'Grace Tan' }]);
      }
    });

    it('stops the helper and viewer editing profiles or the pick-up allow-list', async () => {
      for (const u of [helper, viewer]) {
        await expect(t.as(u, `insert into child_profiles (household_id, name, date_of_birth) values ($1, 'Fake', '2020-01-01')`, [hh]))
          .rejects.toThrow(/row-level security/);
        await expect(t.as(u,
          `insert into pickup_authorizations (household_id, child_id, name, relationship, phone) values ($1, $2, 'Bob', 'Friend', '91234567')`,
          [hh, child])).rejects.toThrow(/row-level security/);
        expect(await t.as(u, `update child_profiles set daily_notes_enabled = true where id = $1 returning id`, [baby])).toEqual([]);
        expect(await t.as(u, `delete from pickup_authorizations returning id`)).toEqual([]);
      }
    });

    it('lets only employers set the timetable and routines', async () => {
      const [row] = await t.as<{ id: string }>(owner,
        `insert into child_timetable (household_id, child_id, kind, days_of_week, starts_at) values ($1, $2, 'pickUp', '{1,2,3,4,5}', '13:30') returning id`,
        [hh, child]);
      expect(row.id).toBeTruthy();
      await expect(t.as(helper,
        `insert into child_routines (household_id, child_id, kind, starts_at, days_of_week) values ($1, $2, 'bath', '18:30', '{0}')`,
        [hh, child])).rejects.toThrow(/row-level security/);
      await expect(t.as(owner,
        `insert into child_routines (household_id, child_id, kind, starts_at, days_of_week) values ($1, $2, 'screenTime', '19:00', '{0}')`,
        [hh, child])).rejects.toThrow(/check constraint/);
      await expect(t.as(owner,
        `insert into child_timetable (household_id, child_id, kind, days_of_week, starts_at) values ($1, $2, 'cca', '{7}', '10:00')`,
        [hh, child])).rejects.toThrow(/check constraint/);
    });

    it('lets the helper tick an appointment done but not change its details', async () => {
      const [appt] = await t.as<{ id: string }>(owner,
        `insert into child_appointments (household_id, child_id, kind, text, starts_at) values ($1, $2, 'vaccination', 'MMR', now() + interval '2 days') returning id`,
        [hh, baby]);
      await expect(t.as(helper, `insert into child_appointments (household_id, child_id, kind, text, starts_at) values ($1, $2, 'doctor', 'x', now())`, [hh, baby]))
        .rejects.toThrow(/row-level security/);
      await expect(t.as(helper, `update child_appointments set text = 'Changed' where id = $1`, [appt.id])).rejects.toThrow(/only employers/);
      expect(await t.as(helper, `update child_appointments set done = true where id = $1 returning done`, [appt.id])).toEqual([{ done: true }]);
      expect(await t.as(viewer, `update child_appointments set done = false where id = $1 returning id`, [appt.id])).toEqual([]);
    });
  });

  describe('carer logging (MC3, MC4, MC6, MC7, MC9)', () => {
    it('lets the helper check in as herself, only with an allow-listed collector', async () => {
      const rows = await t.as<{ checked_in_by: string }>(helper,
        `insert into child_checkins (household_id, child_id, kind) values ($1, $2, 'pickedUp') returning checked_in_by`, [hh, child]);
      expect(rows).toEqual([{ checked_in_by: helper }]);
      expect(await t.as(helper,
        `insert into child_checkins (household_id, child_id, kind, collected_by) values ($1, $2, 'pickedUp', 'grace tan') returning id`,
        [hh, child])).toHaveLength(1);
      await expect(t.as(helper,
        `insert into child_checkins (household_id, child_id, kind, collected_by) values ($1, $2, 'pickedUp', 'Stranger')`, [hh, child]))
        .rejects.toThrow(/row-level security/);
      await expect(t.as(helper,
        `insert into child_checkins (household_id, child_id, kind, checked_in_by) values ($1, $2, 'droppedOff', $3)`, [hh, child, owner]))
        .rejects.toThrow(/row-level security/);
      expect(await t.as(owner, 'select id from child_checkins')).toHaveLength(2);
    });

    it('keeps the viewer read-only', async () => {
      await expect(t.as(viewer, `insert into child_checkins (household_id, child_id, kind) values ($1, $2, 'pickedUp')`, [hh, child]))
        .rejects.toThrow(/row-level security/);
      await expect(t.as(viewer, `insert into baby_logs (household_id, child_id, kind, ml) values ($1, $2, 'feed', 120)`, [hh, baby]))
        .rejects.toThrow(/row-level security/);
      await expect(t.as(viewer, `insert into child_meals (household_id, child_id, slot, days_of_week, text) values ($1, $2, 'snack', '{1}', 'x')`, [hh, child]))
        .rejects.toThrow(/row-level security/);
      expect(await t.as(viewer, 'delete from child_checkins returning id')).toEqual([]);
    });

    it('lets the helper log baby feeds, end naps and rejects invalid values', async () => {
      expect(await t.as(helper, `insert into baby_logs (household_id, child_id, kind, ml) values ($1, $2, 'feed', 120) returning id`, [hh, baby])).toHaveLength(1);
      const [nap] = await t.as<{ id: string }>(helper, `insert into baby_logs (household_id, child_id, kind) values ($1, $2, 'nap') returning id`, [hh, baby]);
      expect(await t.as(helper, `update baby_logs set nap_end_at = now() + interval '1 hour' where id = $1 returning id`, [nap.id])).toHaveLength(1);
      await expect(t.as(helper, `insert into baby_logs (household_id, child_id, kind, ml) values ($1, $2, 'feed', 900)`, [hh, baby])).rejects.toThrow(/check constraint/);
      await expect(t.as(helper, `insert into baby_logs (household_id, child_id, kind) values ($1, $2, 'diaper')`, [hh, baby])).rejects.toThrow(/check constraint/);
      await expect(t.as(helper, `insert into baby_logs (household_id, child_id, kind, celsius, logged_by) values ($1, $2, 'temperature', 38.5, $3)`, [hh, baby, owner]))
        .rejects.toThrow(/row-level security/);
    });

    it('lets a carer edit only her own baby log entries, and never re-attribute them', async () => {
      const [{ id: ownerFeed }] = await t.as<{ id: string }>(owner, `insert into baby_logs (household_id, child_id, kind, ml) values ($1, $2, 'feed', 90) returning id`, [hh, baby]);
      expect(await t.as(helper, `update baby_logs set ml = 10 where id = $1 returning id`, [ownerFeed])).toEqual([]);
      const [{ id: own }] = await t.as<{ id: string }>(helper, `insert into baby_logs (household_id, child_id, kind, ml) values ($1, $2, 'feed', 60) returning id`, [hh, baby]);
      await expect(t.as(helper, `update baby_logs set logged_by = $2 where id = $1`, [own, owner])).rejects.toThrow(/row-level security/);
      expect(await t.as(owner, `update baby_logs set ml = 70, logged_by = $2 where id = $1 returning ml`, [own, owner])).toEqual([{ ml: 70 }]);
    });

    it('lets the helper plan meals and raise school items, but only employers delete items', async () => {
      expect(await t.as(helper, `insert into child_meals (household_id, child_id, slot, days_of_week, text) values ($1, $2, 'lunchbox', '{1,3}', 'Fried rice') returning id`, [hh, child])).toHaveLength(1);
      const [item] = await t.as<{ id: string }>(helper,
        `insert into child_school_items (household_id, child_id, kind, text, needs_parent) values ($1, $2, 'form', 'Consent form', true) returning id`, [hh, child]);
      expect(await t.as(helper, `update child_school_items set status = 'requested' where id = $1 returning status`, [item.id])).toEqual([{ status: 'requested' }]);
      expect(await t.as(helper, `delete from child_school_items where id = $1 returning id`, [item.id])).toEqual([]);
      expect(await t.as(owner, `delete from child_school_items where id = $1 returning id`, [item.id])).toHaveLength(1);
    });

    it('respects the parents\' daily-note switch per child', async () => {
      expect(await t.as(helper, `insert into child_daily_notes (household_id, child_id, text) values ($1, $2, 'Ate well') returning id`, [hh, child])).toHaveLength(1);
      await expect(t.as(helper, `insert into child_daily_notes (household_id, child_id, text) values ($1, $2, 'Slept well')`, [hh, baby]))
        .rejects.toThrow(/row-level security/);
      await t.as(owner, 'update child_profiles set daily_notes_enabled = false where id = $1', [child]);
      await expect(t.as(helper, `insert into child_daily_notes (household_id, child_id, text) values ($1, $2, 'Again')`, [hh, child]))
        .rejects.toThrow(/row-level security/);
      await expect(t.as(viewer, `insert into child_daily_notes (household_id, child_id, text) values ($1, $2, 'x')`, [hh, child]))
        .rejects.toThrow(/row-level security/);
      expect(await t.as<{ text: string }>(viewer, 'select text from child_daily_notes')).toEqual([{ text: 'Ate well' }]);
    });
  });
});
