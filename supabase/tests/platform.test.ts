import { createTestDb, uid, type TestDb } from './harness';

describe('platform: translation_feedback + notification_prefs (RLS)', () => {
  let t: TestDb;
  const owner = uid(11);
  const coEmployer = uid(12);
  const family = uid(13);
  const helper = uid(14);
  const viewer = uid(15);
  const otherOwner = uid(16);
  let hh: string;
  let otherHh: string;

  const report = (as: string, household: string, text: string, author = as) =>
    t.as<{ id: string }>(as,
      `insert into translation_feedback (household_id, author_id, original_text, source_lang, reader_lang, suggestion)
       values ($1, $2, $3, 'zh-Hans', 'id', 'Sedikit garam') returning id`, [household, author, text]);

  beforeAll(async () => {
    t = await createTestDb();
    for (const u of [owner, coEmployer, family, helper, viewer, otherOwner]) await t.createUser(u);
    [{ id: hh }] = await t.as<{ id: string }>(owner, `select public.create_household('Tan Family', 'Mei Ling') as id`);
    [{ id: otherHh }] = await t.as<{ id: string }>(otherOwner, `select public.create_household('Lim Family', 'Lim') as id`);
    const members: [string, string, string][] = [[coEmployer, 'Wei Jie', 'coEmployer'], [family, 'Ethan', 'family'], [helper, 'Siti', 'helper'], [viewer, 'Ah Ma', 'viewer']];
    for (const [user, name, role] of members) {
      await t.admin(`insert into household_members (household_id, user_id, display_name, role) values ($1, $2, $3, $4)`, [hh, user, name, role]);
    }
    await report(helper, hh, '少盐');
    await report(viewer, hh, 'Nenek tidur');
    await report(family, hh, '扫地');
    await report(otherOwner, otherHh, '洗碗');
  });
  afterAll(async () => t?.close());

  describe('translation_feedback', () => {
    it('lets employers read every report in their household only', async () => {
      for (const u of [owner, coEmployer]) {
        const rows = await t.as<{ original_text: string }>(u, 'select original_text from translation_feedback order by original_text');
        expect(rows.map((r) => r.original_text).sort()).toEqual(['Nenek tidur', '少盐', '扫地'].sort());
      }
    });

    it('lets helper, family and viewer read only their own report', async () => {
      expect(await t.as(helper, 'select original_text from translation_feedback')).toEqual([{ original_text: '少盐' }]);
      expect(await t.as(viewer, 'select original_text from translation_feedback')).toEqual([{ original_text: 'Nenek tidur' }]);
      expect(await t.as(family, 'select original_text from translation_feedback')).toEqual([{ original_text: '扫地' }]);
    });

    it('isolates households', async () => {
      expect(await t.as(otherOwner, 'select original_text from translation_feedback')).toEqual([{ original_text: '洗碗' }]);
      await expect(report(otherOwner, hh, 'spam')).rejects.toThrow();
      await expect(t.anon('select id from translation_feedback')).rejects.toThrow();
    });

    it('defaults the author to the caller and forbids reporting as someone else', async () => {
      const [row] = await t.as<{ author_id: string }>(helper,
        `insert into translation_feedback (household_id, original_text, source_lang, reader_lang) values ($1, 'Jemur baju', 'id', 'en') returning author_id`, [hh]);
      expect(row.author_id).toBe(helper);
      await expect(report(helper, hh, 'fake', owner)).rejects.toThrow();
    });

    it('forbids pre-resolved reports and same-language reports', async () => {
      await expect(t.as(helper,
        `insert into translation_feedback (household_id, author_id, original_text, source_lang, reader_lang, status) values ($1, $2, 'x', 'id', 'en', 'resolved')`,
        [hh, helper])).rejects.toThrow();
      await expect(t.as(helper,
        `insert into translation_feedback (household_id, author_id, original_text, source_lang, reader_lang) values ($1, $2, 'x', 'id', 'id')`,
        [hh, helper])).rejects.toThrow();
    });

    it('only employers resolve or delete', async () => {
      for (const u of [helper, family, viewer, otherOwner]) {
        expect(await t.as(u, `update translation_feedback set status = 'resolved' where household_id = $1 returning id`, [hh])).toEqual([]);
        expect(await t.as(u, `delete from translation_feedback where household_id = $1 returning id`, [hh])).toEqual([]);
      }
      const rows = await t.as<{ status: string }>(coEmployer,
        `update translation_feedback set status = 'resolved', resolved_by = $1, resolved_at = now() where original_text = '少盐' returning status`, [coEmployer]);
      expect(rows).toEqual([{ status: 'resolved' }]);
      expect(await t.as(owner, `delete from translation_feedback where original_text = 'Jemur baju' returning id`)).toHaveLength(1);
    });
  });

  describe('translation_feedback resolution integrity', () => {
    it('employers cannot rewrite the report or resolve it in someone else\'s name', async () => {
      await expect(t.as(owner, `update translation_feedback set original_text = 'rewritten' where original_text = 'Nenek tidur'`)).rejects.toThrow(/permission denied/);
      await expect(t.as(owner, `update translation_feedback set author_id = $1 where original_text = 'Nenek tidur'`, [owner])).rejects.toThrow(/permission denied/);
      await expect(t.as(owner,
        `update translation_feedback set status = 'resolved', resolved_by = $1, resolved_at = now() where original_text = 'Nenek tidur'`, [coEmployer]))
        .rejects.toThrow(/row-level security/);
      expect(await t.as(owner,
        `update translation_feedback set status = 'resolved', resolved_by = $1, resolved_at = now() where original_text = 'Nenek tidur' returning status`, [owner]))
        .toEqual([{ status: 'resolved' }]);
    });
  });

  describe('notification_prefs', () => {
    it('lets each member write and read only her own prefs', async () => {
      await t.as(helper, `insert into notification_prefs (household_id, user_id, reminder_lead_min) values ($1, $2, 15)`, [hh, helper]);
      await t.as(owner, `insert into notification_prefs (household_id, user_id, family_alerts) values ($1, $2, false)`, [hh, owner]);
      expect(await t.as(helper, 'select user_id, reminder_lead_min from notification_prefs')).toEqual([{ user_id: helper, reminder_lead_min: 15 }]);
      expect(await t.as(owner, 'select user_id from notification_prefs')).toEqual([{ user_id: owner }]);
      expect(await t.as(viewer, 'select user_id from notification_prefs')).toEqual([]);
    });

    it('stops employers from changing or creating the helper’s prefs', async () => {
      expect(await t.as(owner, `update notification_prefs set enabled = false where user_id = $1 returning user_id`, [helper])).toEqual([]);
      expect(await t.as(owner, `delete from notification_prefs where user_id = $1 returning user_id`, [helper])).toEqual([]);
      await expect(t.as(owner, `insert into notification_prefs (household_id, user_id) values ($1, $2)`, [hh, viewer])).rejects.toThrow();
      const [row] = await t.admin<{ enabled: boolean }>('select enabled from notification_prefs where user_id = $1', [helper]);
      expect(row.enabled).toBe(true);
    });

    it('lets a member update her own prefs but not move them to another household', async () => {
      expect(await t.as(helper, `update notification_prefs set daily_digest = false where user_id = $1 returning daily_digest`, [helper]))
        .toEqual([{ daily_digest: false }]);
      await expect(t.as(helper, `update notification_prefs set household_id = $1 where user_id = $2`, [otherHh, helper])).rejects.toThrow();
    });

    it('rejects prefs for a household the caller is not in, and out-of-range values', async () => {
      await expect(t.as(otherOwner, `insert into notification_prefs (household_id, user_id) values ($1, $2)`, [hh, otherOwner])).rejects.toThrow();
      await expect(t.as(viewer, `insert into notification_prefs (household_id, user_id, reminder_lead_min) values ($1, $2, 999)`, [hh, viewer])).rejects.toThrow();
    });
  });
});
