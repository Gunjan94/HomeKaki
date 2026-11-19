import { createTestDb, uid, type TestDb } from './harness';

describe('rest: rest_settings, rest_proposals, leave_records (RLS)', () => {
  let t: TestDb;
  const owner = uid(11);
  const co = uid(12);
  const family = uid(13);
  const helper = uid(14);
  const viewer = uid(15);
  const outsider = uid(16);
  let hh: string;
  let other: string;

  const join = (user: string, role: string) =>
    t.admin(`insert into household_members (household_id, user_id, display_name, role) values ($1, $2, 'M', $3)`, [hh, user, role]);

  const propose = (user: string, date: string, swapTo: string | null, household = hh) =>
    t.as<{ id: string }>(user,
      `insert into rest_proposals (household_id, rest_date, swap_to, note_text, note_lang, proposed_by)
       values ($1, $2, $3, 'Teman ulang tahun', 'id', $4) returning id`, [household, date, swapTo, user]);

  const addLeave = (user: string, status: string, from = '2026-12-14', to = '2026-12-27') =>
    t.as<{ id: string }>(user,
      `insert into leave_records (household_id, leave_type, from_date, to_date, status, created_by)
       values ($1, 'home', $2, $3, $4, $5) returning id`, [hh, from, to, status, user]);

  beforeAll(async () => {
    t = await createTestDb();
    for (const u of [owner, co, family, helper, viewer, outsider]) await t.createUser(u);
    [{ id: hh }] = await t.as<{ id: string }>(owner, `select public.create_household('Tan Family', 'Mei Ling') as id`);
    [{ id: other }] = await t.as<{ id: string }>(outsider, `select public.create_household('Lim Family', 'Lim') as id`);
    await join(co, 'coEmployer');
    await join(family, 'family');
    await join(helper, 'helper');
    await join(viewer, 'viewer');
  });
  afterAll(async () => t?.close());

  describe('rest_settings', () => {
    it('lets only the owner configure the weekly rest day', async () => {
      const rows = await t.as(owner,
        `insert into rest_settings (household_id, pattern_kind, full_day, updated_by) values ($1, 'full', 0, $2) returning full_day`, [hh, owner]);
      expect(rows).toEqual([{ full_day: 0 }]);
      for (const u of [co, helper, viewer]) {
        expect(await t.as(u, `update rest_settings set full_day = 6, updated_by = $2 where household_id = $1 returning household_id`, [hh, u])).toEqual([]);
      }
      await expect(t.as(helper,
        `insert into rest_settings (household_id, pattern_kind, full_day, updated_by) values ($1, 'full', 3, $2)`, [other, helper])).rejects.toThrow();
    });

    it('accepts two half days on different days and rejects inconsistent patterns', async () => {
      const rows = await t.as(owner,
        `update rest_settings set pattern_kind = 'halfDays', full_day = null, half_a_day = 3, half_a_part = 'pm',
           half_b_day = 6, half_b_part = 'am', updated_by = $2 where household_id = $1 returning half_b_day`, [hh, owner]);
      expect(rows).toEqual([{ half_b_day: 6 }]);
      await expect(t.as(owner, `update rest_settings set half_b_day = 3 where household_id = $1`, [hh])).rejects.toThrow();
      await expect(t.as(owner, `update rest_settings set full_day = 1 where household_id = $1`, [hh])).rejects.toThrow();
    });

    it('is readable by every member (viewer included) but not by other households', async () => {
      for (const u of [co, family, helper, viewer]) {
        expect(await t.as(u, 'select pattern_kind from rest_settings')).toEqual([{ pattern_kind: 'halfDays' }]);
      }
      expect(await t.as(outsider, 'select household_id from rest_settings')).toEqual([]);
      await expect(t.anon('select household_id from rest_settings')).rejects.toThrow();
    });
  });

  describe('rest_proposals', () => {
    let pid: string;

    it('lets the helper propose a swap as pending', async () => {
      [{ id: pid }] = await propose(helper, '2026-11-29', '2026-12-02');
      const rows = await t.as<{ status: string }>(owner, 'select status from rest_proposals where id = $1', [pid]);
      expect(rows).toEqual([{ status: 'pending' }]);
    });

    it('stops employers, family, viewer and outsiders from proposing, and the helper from self-approving', async () => {
      for (const u of [owner, co, family, viewer]) await expect(propose(u, '2026-12-06', '2026-12-08')).rejects.toThrow();
      await expect(propose(outsider, '2026-12-06', '2026-12-08')).rejects.toThrow();
      await expect(t.as(helper,
        `insert into rest_proposals (household_id, rest_date, status, proposed_by) values ($1, '2026-12-06', 'approved', $2)`, [hh, helper]))
        .rejects.toThrow();
      await expect(t.as(helper, `update rest_proposals set status = 'approved' where id = $1`, [pid])).rejects.toThrow(/row-level security/);
    });

    it('rejects a swap to the same date', async () => {
      await expect(propose(helper, '2026-12-06', '2026-12-06')).rejects.toThrow();
    });

    it('hides proposals from other households', async () => {
      expect(await t.as(outsider, 'select id from rest_proposals')).toEqual([]);
      expect(await t.as(viewer, 'select id from rest_proposals')).toHaveLength(1);
      expect(await t.as(family, 'select id from rest_proposals')).toHaveLength(1);
    });

    it('does not let family or viewer decide', async () => {
      for (const u of [family, viewer]) {
        expect(await t.as(u, `update rest_proposals set status = 'approved', decided_by = $2 where id = $1 returning id`, [pid, u])).toEqual([]);
      }
    });

    it('lets a co-employer approve, recording who decided, and keeps details immutable', async () => {
      await expect(t.as(co, `update rest_proposals set status = 'approved', decided_by = $2, swap_to = '2026-12-03' where id = $1`, [pid, co]))
        .rejects.toThrow(/immutable/);
      await expect(t.as(co, `update rest_proposals set status = 'approved', decided_by = $2 where id = $1`, [pid, owner])).rejects.toThrow();
      const rows = await t.as(co,
        `update rest_proposals set status = 'approved', decided_by = $2, decided_at = now() where id = $1 returning status`, [pid, co]);
      expect(rows).toEqual([{ status: 'approved' }]);
      expect(await t.as(owner, `update rest_proposals set status = 'declined', decided_by = $2 where id = $1 returning id`, [pid, owner])).toEqual([]);
    });

    it('lets the helper withdraw only her own pending proposal', async () => {
      const [{ id }] = await propose(helper, '2026-12-13', '2026-12-15');
      await expect(t.as(owner, `update rest_proposals set status = 'cancelled' where id = $1`, [id])).rejects.toThrow(/row-level security/);
      await expect(t.as(helper, `update rest_proposals set status = 'approved' where id = $1`, [id])).rejects.toThrow();
      expect(await t.as(helper, `update rest_proposals set status = 'cancelled' where id = $1 returning status`, [id])).toEqual([{ status: 'cancelled' }]);
      expect(await t.as(helper, `update rest_proposals set status = 'cancelled' where id = $1 returning id`, [pid])).toEqual([]);
    });

    it('allows no deletes', async () => {
      await expect(t.as(owner, 'delete from rest_proposals where id = $1', [pid])).rejects.toThrow();
    });
  });

  describe('leave_records', () => {
    it('lets the helper record her leave only as pending', async () => {
      const [{ id }] = await addLeave(helper, 'pending', '2026-11-20', '2026-11-20');
      expect(id).toBeTruthy();
      await expect(addLeave(helper, 'approved', '2026-11-21', '2026-11-21')).rejects.toThrow();
    });

    it('lets employers record approved leave and stops family, viewer and outsiders', async () => {
      expect(await addLeave(owner, 'approved')).toHaveLength(1);
      expect(await addLeave(co, 'pending', '2027-01-04', '2027-01-04')).toHaveLength(1);
      for (const u of [family, viewer, outsider]) await expect(addLeave(u, 'pending', '2027-02-01', '2027-02-01')).rejects.toThrow();
    });

    it('enforces date order and the 90-day limit', async () => {
      await expect(addLeave(owner, 'approved', '2027-03-10', '2027-03-09')).rejects.toThrow();
      await expect(addLeave(owner, 'approved', '2027-03-01', '2027-06-30')).rejects.toThrow();
    });

    it('is visible to all members, including the helper, but isolated from other households', async () => {
      expect(await t.as(helper, 'select id from leave_records')).toHaveLength(3);
      expect(await t.as(viewer, 'select id from leave_records')).toHaveLength(3);
      expect(await t.as(outsider, 'select id from leave_records')).toEqual([]);
    });

    it('lets employers approve pending leave; the helper cannot approve or edit dates', async () => {
      const [{ id }] = await t.admin<{ id: string }>(`select id from leave_records where status = 'pending' and created_by = $1`, [helper]);
      await expect(t.as(helper, `update leave_records set status = 'approved' where id = $1`, [id])).rejects.toThrow(/row-level security/);
      await expect(t.as(helper, `update leave_records set status = 'cancelled', to_date = '2026-11-25' where id = $1`, [id])).rejects.toThrow();
      expect(await t.as(viewer, `update leave_records set status = 'approved' where id = $1 returning id`, [id])).toEqual([]);
      const rows = await t.as(owner, `update leave_records set status = 'approved', decided_by = $2, decided_at = now() where id = $1 returning status`, [id, owner]);
      expect(rows).toEqual([{ status: 'approved' }]);
      expect(await t.as(helper, `update leave_records set status = 'cancelled' where id = $1 returning id`, [id])).toEqual([]);
    });

    it('stamps the deciding employer and only moves status forward', async () => {
      const [{ id }] = await addLeave(helper, 'pending', '2027-02-01', '2027-02-02');
      expect(await t.as(owner, `update leave_records set status = 'approved' where id = $1 returning decided_by`, [id])).toEqual([{ decided_by: owner }]);
      expect(await t.as(co, `update leave_records set note_text = 'Ok', decided_by = $2 where id = $1 returning decided_by`, [id, co])).toEqual([{ decided_by: owner }]);
      await expect(t.as(owner, `update leave_records set status = 'pending' where id = $1`, [id])).rejects.toThrow(/cannot move/);
      expect(await t.as(owner, `update leave_records set status = 'cancelled' where id = $1 returning status`, [id])).toEqual([{ status: 'cancelled' }]);
      await expect(t.as(owner, `update leave_records set status = 'approved' where id = $1`, [id])).rejects.toThrow(/cannot move/);
      const [{ id: declined }] = await addLeave(helper, 'pending', '2027-02-08', '2027-02-08');
      expect(await t.as(co, `update leave_records set status = 'declined', decided_by = $2 where id = $1 returning decided_by`, [declined, owner])).toEqual([{ decided_by: co }]);
      await expect(t.as(owner, `update leave_records set status = 'approved' where id = $1`, [declined])).rejects.toThrow(/cannot move/);
      const [approved] = await t.as<{ decided_by: string }>(owner,
        `insert into leave_records (household_id, leave_type, from_date, to_date, status) values ($1, 'annual', '2027-03-01', '2027-03-02', 'approved') returning decided_by`, [hh]);
      expect(approved.decided_by).toBe(owner);
    });

    it('pins search_path on both guards', async () => {
      const rows = await t.admin<{ proconfig: string[] | null }>(`select proconfig from pg_proc where proname in ('rest_proposals_guard', 'leave_records_guard')`);
      expect(rows).toHaveLength(2);
      for (const r of rows) expect(r.proconfig).toContain('search_path=public');
    });

    it('lets the helper withdraw her own pending leave', async () => {
      const [{ id }] = await addLeave(helper, 'pending', '2027-01-11', '2027-01-12');
      expect(await t.as(helper, `update leave_records set status = 'cancelled' where id = $1 returning status`, [id])).toEqual([{ status: 'cancelled' }]);
    });
  });
});
