import { createTestDb, uid, type TestDb } from './harness';

describe('tasks + helper requests (RLS)', () => {
  let t: TestDb;
  const owner = uid(11);
  const family = uid(12);
  const helper = uid(13);
  const viewer = uid(14);
  const helper2 = uid(15);
  const otherOwner = uid(21);
  const otherHelper = uid(22);
  let hh: string;
  let hh2: string;
  let taskId: string;
  let task2: string;

  const insertTask = (user: string, household: string, title = 'Sweep') =>
    t.as<{ id: string }>(user, `insert into tasks (household_id, title, repeat, time_of_day) values ($1, $2, '{"kind":"daily"}', '09:00') returning id`, [household, title]);

  beforeAll(async () => {
    t = await createTestDb();
    for (const u of [owner, family, helper, helper2, viewer, otherOwner, otherHelper]) await t.createUser(u);
    [{ id: hh }] = await t.as<{ id: string }>(owner, `select public.create_household('Tan', 'Mei Ling') as id`);
    [{ id: hh2 }] = await t.as<{ id: string }>(otherOwner, `select public.create_household('Lim', 'Grace') as id`);
    const add = (h: string, u: string, role: string) =>
      t.admin(`insert into household_members (household_id, user_id, display_name, role) values ($1, $2, $3, $4)`, [h, u, role, role]);
    await add(hh, family, 'family');
    await add(hh, helper, 'helper');
    await add(hh, viewer, 'viewer');
    await add(hh, helper2, 'helper');
    await add(hh2, otherHelper, 'helper');
    [{ id: taskId }] = await insertTask(owner, hh);
    [{ id: task2 }] = await insertTask(otherOwner, hh2, 'Other household task');
  });
  afterAll(async () => t?.close());

  describe('tasks', () => {
    it('family members create tasks as themselves', async () => {
      const [row] = await insertTask(family, hh, 'Iron uniform');
      expect(row.id).toBeTruthy();
      await expect(
        t.as(family, `insert into tasks (household_id, title, repeat, created_by) values ($1, 'x', '{"kind":"daily"}', $2)`, [hh, owner]),
      ).rejects.toThrow();
    });
    it('helper and viewer cannot create, edit or delete tasks', async () => {
      await expect(insertTask(helper, hh)).rejects.toThrow();
      await expect(insertTask(viewer, hh)).rejects.toThrow();
      expect(await t.as(helper, `update tasks set title = 'x' where id = $1 returning id`, [taskId])).toEqual([]);
      expect(await t.as(viewer, `delete from tasks where id = $1 returning id`, [taskId])).toEqual([]);
    });
    it('every member reads their own household only', async () => {
      for (const u of [owner, family, helper, viewer]) {
        const rows = await t.as<{ household_id: string }>(u, 'select household_id from tasks');
        expect(rows.length).toBeGreaterThan(0);
        expect(rows.every((r) => r.household_id === hh)).toBe(true);
      }
      expect(await t.as(otherHelper, 'select id from tasks where id = $1', [taskId])).toEqual([]);
      await expect(t.anon('select id from tasks')).rejects.toThrow();
    });
    it('another household cannot edit or plant tasks here', async () => {
      expect(await t.as(otherOwner, `update tasks set title = 'hacked' where id = $1 returning id`, [taskId])).toEqual([]);
      await expect(insertTask(otherOwner, hh)).rejects.toThrow();
    });
    it('only stores bounded storage paths inside the household as task photos', async () => {
      const photo = (url: string) =>
        t.as(owner, `insert into tasks (household_id, title, repeat, photo_url) values ($1, 'Photo', '{"kind":"daily"}', $2) returning id`, [hh, url]);
      expect(await photo(`${hh}/tasks/sweep.jpg`)).toHaveLength(1);
      for (const bad of ['https://evil.example/x.png', `${hh2}/tasks/x.jpg`, `${hh}/../${hh2}/x.jpg`, `${hh}/${'a'.repeat(2000)}`]) {
        await expect(photo(bad)).rejects.toThrow(/check constraint/);
      }
    });
    it('rejects malformed repeat rules', async () => {
      await expect(t.as(owner, `insert into tasks (household_id, title, repeat) values ($1, 'x', '{"kind":"yearly"}')`, [hh])).rejects.toThrow();
    });
  });

  describe('completions and steps', () => {
    it('helper completes; family and viewer cannot', async () => {
      const rows = await t.as(helper,
        `insert into task_completions (task_id, household_id, occurrence_date, status) values ($1, $2, '2026-11-19', 'done') returning status`, [taskId, hh]);
      expect(rows).toEqual([{ status: 'done' }]);
      await expect(t.as(owner,
        `insert into task_completions (task_id, household_id, occurrence_date, status) values ($1, $2, '2026-11-20', 'done')`, [taskId, hh])).rejects.toThrow();
      await expect(t.as(viewer,
        `insert into task_completions (task_id, household_id, occurrence_date, status) values ($1, $2, '2026-11-20', 'done')`, [taskId, hh])).rejects.toThrow();
      expect(await t.as(viewer, 'select status from task_completions')).toEqual([{ status: 'done' }]);
    });
    it("needs a reason for can't do", async () => {
      await expect(t.as(helper,
        `insert into task_completions (task_id, household_id, occurrence_date, status) values ($1, $2, '2026-11-21', 'cantDo')`, [taskId, hh])).rejects.toThrow();
    });
    it("cannot answer another household's task, even by spoofing household_id", async () => {
      await expect(t.as(helper,
        `insert into task_completions (task_id, household_id, occurrence_date, status) values ($1, $2, '2026-11-19', 'done')`, [task2, hh])).rejects.toThrow();
      await expect(t.as(otherHelper,
        `insert into task_completions (task_id, household_id, occurrence_date, status) values ($1, $2, '2026-11-22', 'done')`, [taskId, hh])).rejects.toThrow();
      expect(await t.as(otherHelper, 'select id from task_completions')).toEqual([]);
    });
    it('only stores household storage paths as proof photos', async () => {
      await expect(t.as(helper,
        `insert into task_completions (task_id, household_id, occurrence_date, status, proof_url) values ($1, $2, '2026-11-25', 'done', 'https://evil.example/p.jpg')`,
        [taskId, hh])).rejects.toThrow(/check constraint/);
      expect(await t.as(helper,
        `insert into task_completions (task_id, household_id, occurrence_date, status, proof_url) values ($1, $2, '2026-11-25', 'done', $3) returning id`,
        [taskId, hh, `${hh}/proofs/1.jpg`])).toHaveLength(1);
    });
    it("a helper cannot edit or delete another helper's step checks", async () => {
      await t.as(helper, `insert into task_step_checks (task_id, household_id, occurrence_date, step_id) values ($1, $2, '2026-11-26', 's1')`, [taskId, hh]);
      expect(await t.as(helper2, `delete from task_step_checks where occurrence_date = '2026-11-26' returning step_id`)).toEqual([]);
      expect(await t.as(helper2, `update task_step_checks set step_id = 's9' where occurrence_date = '2026-11-26' returning step_id`)).toEqual([]);
      expect(await t.as(helper, `delete from task_step_checks where occurrence_date = '2026-11-26' returning step_id`)).toEqual([{ step_id: 's1' }]);
    });
    it('helper ticks steps; family reads them', async () => {
      await t.as(helper, `insert into task_step_checks (task_id, household_id, occurrence_date, step_id) values ($1, $2, '2026-11-19', 's1')`, [taskId, hh]);
      expect(await t.as(owner, 'select step_id from task_step_checks')).toEqual([{ step_id: 's1' }]);
      await expect(t.as(owner, `insert into task_step_checks (task_id, household_id, occurrence_date, step_id) values ($1, $2, '2026-11-19', 's2')`, [taskId, hh])).rejects.toThrow();
    });
  });

  describe('reschedule (exceptions)', () => {
    it('family moves occurrences; helper cannot', async () => {
      const rows = await t.as(owner,
        `insert into task_exceptions (task_id, household_id, original_date, kind, to_date) values ($1, $2, '2026-11-19', 'move', '2026-11-21') returning kind`, [taskId, hh]);
      expect(rows).toEqual([{ kind: 'move' }]);
      await expect(t.as(helper,
        `insert into task_exceptions (task_id, household_id, original_date, kind) values ($1, $2, '2026-11-20', 'skip')`, [taskId, hh])).rejects.toThrow();
      await expect(t.as(owner,
        `insert into task_exceptions (task_id, household_id, original_date, kind) values ($1, $2, '2026-11-23', 'move')`, [taskId, hh])).rejects.toThrow();
    });
  });

  describe('comments', () => {
    it('family and helper comment as themselves; viewer reads only', async () => {
      await t.as(helper, `insert into task_comments (task_id, household_id, body, lang) values ($1, $2, 'Sudah', 'id')`, [taskId, hh]);
      await t.as(family, `insert into task_comments (task_id, household_id, body, lang) values ($1, $2, 'Thanks', 'en')`, [taskId, hh]);
      await expect(t.as(viewer, `insert into task_comments (task_id, household_id, body, lang) values ($1, $2, 'x', 'zh-Hans')`, [taskId, hh])).rejects.toThrow();
      await expect(t.as(helper,
        `insert into task_comments (task_id, household_id, body, lang, author_id) values ($1, $2, 'fake', 'en', $3)`, [taskId, hh, owner])).rejects.toThrow();
      const rows = await t.as<{ body: string; lang: string }>(viewer, 'select body, lang from task_comments order by created_at');
      expect(rows.map((r) => r.lang).sort()).toEqual(['en', 'id']);
      expect(await t.as(otherOwner, 'select id from task_comments')).toEqual([]);
    });
    it('only the author deletes a comment', async () => {
      expect(await t.as(owner, `delete from task_comments where lang = 'id' returning id`)).toEqual([]);
      expect(await t.as(helper, `delete from task_comments where lang = 'id' returning lang`)).toEqual([{ lang: 'id' }]);
    });
  });

  describe('helper requests', () => {
    let reqId: string;
    it('helper raises requests; family and viewer cannot', async () => {
      [{ id: reqId }] = await t.as<{ id: string }>(helper,
        `insert into helper_requests (household_id, kind, body, lang, amount_cents) values ($1, 'needMoney', 'Pasar', 'id', 5000) returning id`, [hh]);
      await expect(t.as(owner, `insert into helper_requests (household_id, kind, body, lang) values ($1, 'question', 'x', 'en')`, [hh])).rejects.toThrow();
      await expect(t.as(viewer, `insert into helper_requests (household_id, kind, body, lang) values ($1, 'question', 'x', 'en')`, [hh])).rejects.toThrow();
      await expect(t.as(helper, `insert into helper_requests (household_id, kind, body, lang, status) values ($1, 'question', 'x', 'id', 'approved')`, [hh])).rejects.toThrow();
      await expect(t.as(helper, `insert into helper_requests (household_id, kind, body, lang) values ($1, 'needMoney', 'no amount', 'id')`, [hh])).rejects.toThrow();
      await expect(t.as(otherHelper, `insert into helper_requests (household_id, kind, body, lang) values ($1, 'question', 'x', 'id')`, [hh])).rejects.toThrow();
    });
    it('family moves status forward; helper cannot approve her own request', async () => {
      expect(await t.as(helper, `update helper_requests set status = 'approved' where id = $1 returning id`, [reqId])).toEqual([]);
      expect(await t.as(owner, `update helper_requests set status = 'seen' where id = $1 returning status`, [reqId])).toEqual([{ status: 'seen' }]);
      expect(await t.as(family, `update helper_requests set status = 'approved' where id = $1 returning status`, [reqId])).toEqual([{ status: 'approved' }]);
      await expect(t.as(owner, `update helper_requests set status = 'new' where id = $1`, [reqId])).rejects.toThrow(/backwards/);
      await expect(t.as(owner, `update helper_requests set amount_cents = 1 where id = $1`, [reqId])).rejects.toThrow(/read-only/);
      expect(await t.as(viewer, `update helper_requests set status = 'done' where id = $1 returning id`, [reqId])).toEqual([]);
    });
    it('status is visible to the helper and hidden from other households', async () => {
      expect(await t.as(helper, 'select status from helper_requests where id = $1', [reqId])).toEqual([{ status: 'approved' }]);
      expect(await t.as(otherOwner, 'select id from helper_requests')).toEqual([]);
      expect(await t.as(otherOwner, `update helper_requests set status = 'done' where id = $1 returning id`, [reqId])).toEqual([]);
    });
    it('caps the number of resolutions on a request', async () => {
      const [{ id }] = await t.as<{ id: string }>(helper, `insert into helper_requests (household_id, kind, body, lang) values ($1, 'question', 'Lagi?', 'id') returning id`, [hh]);
      await expect(t.as(owner, `update helper_requests set resolutions = (select jsonb_agg(i) from generate_series(1, 51) i) where id = $1`, [id]))
        .rejects.toThrow(/check constraint/);
    });
    it('helper withdraws only while still new', async () => {
      expect(await t.as(helper, 'delete from helper_requests where id = $1 returning id', [reqId])).toEqual([]);
      const [{ id }] = await t.as<{ id: string }>(helper, `insert into helper_requests (household_id, kind, body, lang) values ($1, 'question', 'Boleh?', 'id') returning id`, [hh]);
      expect(await t.as(helper, 'delete from helper_requests where id = $1 returning id', [id])).toEqual([{ id }]);
    });
  });

  it('pins search_path on the request guard', async () => {
    const [row] = await t.admin<{ proconfig: string[] | null }>(`select proconfig from pg_proc where proname = 'helper_requests_guard'`);
    expect(row.proconfig).toContain('search_path=public');
  });

  it('deleting a task cascades to its rows', async () => {
    await t.as(owner, 'delete from tasks where id = $1', [taskId]);
    const [{ n }] = await t.admin<{ n: number }>('select count(*)::int as n from task_completions where task_id = $1', [taskId]);
    expect(n).toBe(0);
  });
});
