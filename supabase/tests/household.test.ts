import { createTestDb, uid, type TestDb } from './harness';

describe('household feature: profiles, member settings, private notes, export requests (RLS)', () => {
  let t: TestDb;
  const owner = uid(11);
  const coEmployer = uid(12);
  const helper = uid(13);
  const viewer = uid(14);
  const ownerB = uid(15);
  const helperB = uid(16);
  let hh: string;
  let hhB: string;
  const memberId: Record<string, string> = {};

  const invite = async (by: string, house: string, role: string, name: string, who: string) => {
    const [inv] = await t.as<{ token: string }>(by,
      `insert into household_invites (household_id, role, display_name, created_by) values ($1, $2, $3, $4) returning token`,
      [house, role, name, by]);
    await t.as(who, `select public.accept_invite($1)`, [inv.token]);
  };

  beforeAll(async () => {
    t = await createTestDb();
    for (const u of [owner, coEmployer, helper, viewer, ownerB, helperB]) await t.createUser(u);
    hh = (await t.as<{ id: string }>(owner, `select public.create_household('Tan Family', 'Mei Ling') as id`))[0].id;
    hhB = (await t.as<{ id: string }>(ownerB, `select public.create_household('Lim Family', 'Aisha') as id`))[0].id;
    await invite(owner, hh, 'coEmployer', 'Wei Jie', coEmployer);
    await invite(owner, hh, 'helper', 'Siti', helper);
    await invite(owner, hh, 'viewer', 'Ah Ma', viewer);
    await invite(ownerB, hhB, 'helper', 'Maria', helperB);
    const rows = await t.admin<{ id: string; user_id: string }>('select id, user_id from household_members');
    for (const r of rows) memberId[r.user_id] = r.id;
  });
  afterAll(async () => t?.close());

  describe('household_profiles', () => {
    it('only the owner can create and update the care profile', async () => {
      await expect(t.as(helper, `insert into household_profiles (household_id) values ($1)`, [hh])).rejects.toThrow();
      await t.as(owner, `insert into household_profiles (household_id, care, elderly_count) values ($1, '{"elderly":true,"children":false,"pets":true}', 1)`, [hh]);
      expect(await t.as(coEmployer, `update household_profiles set pets_count = 3 where household_id = $1 returning household_id`, [hh])).toEqual([]);
      expect(await t.as(viewer, `update household_profiles set pets_count = 3 where household_id = $1 returning household_id`, [hh])).toEqual([]);
      expect(await t.as(owner, `update household_profiles set pets_count = 2 where household_id = $1 returning pets_count`, [hh])).toEqual([{ pets_count: 2 }]);
    });

    it('is readable by members of the household only', async () => {
      expect(await t.as(viewer, 'select elderly_count from household_profiles')).toEqual([{ elderly_count: 1 }]);
      expect(await t.as(helper, 'select household_id from household_profiles')).toHaveLength(1);
      expect(await t.as(ownerB, 'select household_id from household_profiles')).toEqual([]);
      await expect(t.anon('select * from household_profiles')).rejects.toThrow();
    });

    it('rejects a malformed care profile', async () => {
      await expect(t.as(ownerB, `insert into household_profiles (household_id, care) values ($1, '{"pets":true}')`, [hhB])).rejects.toThrow();
    });
  });

  describe('member_settings', () => {
    it('each member manages only their own settings', async () => {
      await t.as(helper, `insert into member_settings (member_id, household_id, language) values ($1, $2, 'id')`, [memberId[helper], hh]);
      await t.as(viewer, `insert into member_settings (member_id, household_id, large_text) values ($1, $2, true)`, [memberId[viewer], hh]);
      await expect(t.as(owner, `insert into member_settings (member_id, household_id) values ($1, $2)`, [memberId[coEmployer], hh])).rejects.toThrow();
      expect(await t.as(owner, `update member_settings set large_text = true where member_id = $1 returning member_id`, [memberId[helper]])).toEqual([]);
      expect(await t.as(owner, 'select member_id from member_settings')).toEqual([]);
      expect(await t.as(helper, 'select language from member_settings')).toEqual([{ language: 'id' }]);
      expect(await t.as(viewer, `update member_settings set large_text = false where member_id = $1 returning large_text`, [memberId[viewer]])).toEqual([{ large_text: false }]);
    });

    it('cannot attach settings to a member of another household', async () => {
      await expect(t.as(helperB, `insert into member_settings (member_id, household_id) values ($1, $2)`, [memberId[helperB], hh])).rejects.toThrow();
    });

    it('rejects unsupported languages', async () => {
      await expect(t.as(ownerB, `insert into member_settings (member_id, household_id, language) values ($1, $2, 'fr')`, [memberId[ownerB], hhB])).rejects.toThrow();
    });
  });

  describe('private_notes (O3)', () => {
    let noteId: string;
    beforeAll(async () => {
      noteId = (await t.as<{ id: string }>(helper,
        `insert into private_notes (household_id, body, lang) values ($1, 'Kirim uang ke ibu', 'id') returning id`, [hh]))[0].id;
    });

    it('the helper sees her own note', async () => {
      expect(await t.as(helper, 'select body from private_notes')).toEqual([{ body: 'Kirim uang ke ibu' }]);
    });

    it('is invisible to the owner, co-employer, viewer and other households', async () => {
      for (const u of [owner, coEmployer, viewer, ownerB, helperB]) {
        expect(await t.as(u, 'select id from private_notes')).toEqual([]);
        expect(await t.as(u, 'select id from private_notes where id = $1', [noteId])).toEqual([]);
      }
      await expect(t.anon('select id from private_notes')).rejects.toThrow();
    });

    it('cannot be changed or deleted by the owner', async () => {
      expect(await t.as(owner, `update private_notes set body = 'read it' where id = $1 returning id`, [noteId])).toEqual([]);
      expect(await t.as(owner, 'delete from private_notes where id = $1 returning id', [noteId])).toEqual([]);
      expect(await t.admin('select body from private_notes where id = $1', [noteId])).toEqual([{ body: 'Kirim uang ke ibu' }]);
    });

    it('cannot be forged in the helper’s name or written by family roles', async () => {
      await expect(t.as(owner, `insert into private_notes (household_id, author_id, body) values ($1, $2, 'x')`, [hh, helper])).rejects.toThrow();
      await expect(t.as(owner, `insert into private_notes (household_id, body) values ($1, 'x')`, [hh])).rejects.toThrow();
      await expect(t.as(helperB, `insert into private_notes (household_id, body) values ($1, 'x')`, [hh])).rejects.toThrow();
    });

    it('the helper cannot hand her note to someone else', async () => {
      await expect(t.as(helper, `update private_notes set author_id = $2 where id = $1`, [noteId, owner])).rejects.toThrow();
    });

    it('the helper can edit and delete her note', async () => {
      expect(await t.as(helper, `update private_notes set body = 'Kirim uang tgl 25' where id = $1 returning body`, [noteId])).toEqual([{ body: 'Kirim uang tgl 25' }]);
      const extra = (await t.as<{ id: string }>(helper, `insert into private_notes (household_id, body) values ($1, 'temp') returning id`, [hh]))[0].id;
      expect(await t.as(helper, 'delete from private_notes where id = $1 returning id', [extra])).toEqual([{ id: extra }]);
    });
  });

  describe('data_export_requests (O2 / O4)', () => {
    it('any member can request their own export or account deletion', async () => {
      await t.as(viewer, `insert into data_export_requests (kind) values ('export')`);
      await t.as(helper, `insert into data_export_requests (kind) values ('delete_account')`);
      expect(await t.as(viewer, 'select kind from data_export_requests')).toEqual([{ kind: 'export' }]);
      expect(await t.as(owner, 'select kind from data_export_requests')).toEqual([]);
    });

    it('only employers file a household-wide export; account deletion is never household-scoped', async () => {
      for (const u of [viewer, helper]) {
        await expect(t.as(u, `insert into data_export_requests (household_id, kind) values ($1, 'export')`, [hh])).rejects.toThrow(/row-level security/);
      }
      await expect(t.as(helper, `insert into data_export_requests (household_id, kind) values ($1, 'delete_account')`, [hh])).rejects.toThrow(/row-level security/);
      await expect(t.as(owner, `insert into data_export_requests (household_id, kind) values ($1, 'delete_account')`, [hh])).rejects.toThrow(/row-level security/);
      expect(await t.as(coEmployer, `insert into data_export_requests (household_id, kind) values ($1, 'export') returning kind`, [hh])).toEqual([{ kind: 'export' }]);
      await t.admin(`delete from data_export_requests where user_id = $1`, [coEmployer]);
    });

    it('does not tell outsiders whether a member is a helper', async () => {
      expect(await t.as(ownerB, 'select public.is_helper_member($1, $2) as ok', [memberId[helper], hh])).toEqual([{ ok: false }]);
      expect(await t.as(owner, 'select public.is_helper_member($1, $2) as ok', [memberId[helper], hh])).toEqual([{ ok: true }]);
    });

    it('rejects requests for someone else or another household', async () => {
      await expect(t.as(owner, `insert into data_export_requests (user_id, household_id, kind) values ($1, $2, 'export')`, [helper, hh])).rejects.toThrow();
      await expect(t.as(ownerB, `insert into data_export_requests (household_id, kind) values ($1, 'export')`, [hh])).rejects.toThrow();
      await expect(t.as(viewer, `insert into data_export_requests (household_id, kind, status) values ($1, 'export', 'done')`, [hh])).rejects.toThrow();
    });

    it('the employer can export a leaving helper’s leave history, and she can see the request', async () => {
      await t.as(owner, `insert into data_export_requests (household_id, kind, subject_member_id) values ($1, 'helper_leave_history', $2)`, [hh, memberId[helper]]);
      expect(await t.as<{ kind: string }>(helper, `select kind from data_export_requests where kind = 'helper_leave_history'`)).toEqual([{ kind: 'helper_leave_history' }]);
      expect(await t.as(coEmployer, `select id from data_export_requests`)).toEqual([]);
    });

    it('the helper can request her own leave history; viewers and family cannot request hers', async () => {
      await t.as(helper, `insert into data_export_requests (household_id, kind, subject_member_id) values ($1, 'helper_leave_history', $2)`, [hh, memberId[helper]]);
      await expect(t.as(viewer, `insert into data_export_requests (household_id, kind, subject_member_id) values ($1, 'helper_leave_history', $2)`, [hh, memberId[helper]])).rejects.toThrow();
      await expect(t.as(owner, `insert into data_export_requests (household_id, kind, subject_member_id) values ($1, 'helper_leave_history', $2)`, [hh, memberId[viewer]])).rejects.toThrow();
      await expect(t.as(ownerB, `insert into data_export_requests (household_id, kind, subject_member_id) values ($1, 'helper_leave_history', $2)`, [hhB, memberId[helper]])).rejects.toThrow();
    });

    it('users cannot mark their own requests done; they can cancel pending ones', async () => {
      await expect(t.as(viewer, `update data_export_requests set status = 'done'`)).rejects.toThrow();
      expect(await t.as(viewer, `delete from data_export_requests returning kind`)).toEqual([{ kind: 'export' }]);
    });
  });

  it('the helper keeps her private notes after leaving the household', async () => {
    await t.as(helper, 'delete from household_members where user_id = $1', [helper]);
    expect(await t.as(helper, 'select body from private_notes')).toEqual([{ body: 'Kirim uang tgl 25' }]);
    expect(await t.as(owner, 'select id from private_notes')).toEqual([]);
  });
});
