import { createTestDb, uid, type TestDb } from './harness';

describe('care-pet: RLS for pets, schedules, logs and health notes', () => {
  let t: TestDb;
  const owner = uid(101);
  const coEmployer = uid(102);
  const family = uid(103);
  const helper = uid(104);
  const viewer = uid(105);
  const otherOwner = uid(106);
  const otherHelper = uid(107);
  let hh: string;
  let otherHh: string;
  let pet: string;
  let schedule: string;
  let grooming: string;
  let med: string;
  let appt: string;

  const addMember = (household: string, user: string, role: string) =>
    t.admin(`insert into household_members (household_id, user_id, display_name, role) values ($1, $2, $3, $4)`, [household, user, role, role]);

  beforeAll(async () => {
    t = await createTestDb();
    for (const u of [owner, coEmployer, family, helper, viewer, otherOwner, otherHelper]) await t.createUser(u);
    [{ id: hh }] = await t.as<{ id: string }>(owner, `select public.create_household('Tan Family', 'Mei Ling') as id`);
    [{ id: otherHh }] = await t.as<{ id: string }>(otherOwner, `select public.create_household('Lim Family', 'Mr Lim') as id`);
    await addMember(hh, coEmployer, 'coEmployer');
    await addMember(hh, family, 'family');
    await addMember(hh, helper, 'helper');
    await addMember(hh, viewer, 'viewer');
    await addMember(otherHh, otherHelper, 'helper');
  });
  afterAll(async () => t?.close());

  it('lets an employer create a pet profile with its schedules', async () => {
    [{ id: pet }] = await t.as<{ id: string }>(owner,
      `insert into pet_profiles (household_id, name, pet_type, breed, allergies, microchip)
       values ($1, 'Mochi', 'dog', 'Shiba Inu', '{chicken}', '900164000123456') returning id`, [hh]);
    [{ id: schedule }] = await t.as<{ id: string }>(coEmployer,
      `insert into pet_feeding_schedule (household_id, pet_id, feed_time, food, portion) values ($1, $2, '08:00', 'Kibble', '1 cup') returning id`, [hh, pet]);
    [{ id: grooming }] = await t.as<{ id: string }>(owner,
      `insert into pet_grooming (household_id, pet_id, kind, every_weeks) values ($1, $2, 'bath', 2) returning id`, [hh, pet]);
    [{ id: med }] = await t.as<{ id: string }>(owner,
      `insert into pet_medications (household_id, pet_id, kind, name, every_days, next_due) values ($1, $2, 'licence', 'AVS dog licence', 365, '2026-12-01') returning id`, [hh, pet]);
    [{ id: appt }] = await t.as<{ id: string }>(owner,
      `insert into pet_appointments (household_id, pet_id, appt_at, clinic, reason) values ($1, $2, '2026-11-21T10:30:00+08', 'Mount Pleasant', 'Check-up') returning id`, [hh, pet]);
    expect([pet, schedule, grooming, med, appt].every(Boolean)).toBe(true);
  });

  it('rejects invalid profiles at the database too', async () => {
    await expect(t.as(owner, `insert into pet_profiles (household_id, name, pet_type) values ($1, 'Tiger', 'tiger')`, [hh])).rejects.toThrow();
    await expect(t.as(owner, `insert into pet_profiles (household_id, name, pet_type, microchip) values ($1, 'X', 'cat', '123')`, [hh])).rejects.toThrow();
  });

  it('stops helpers, family and viewers from configuring pets', async () => {
    for (const u of [helper, family, viewer]) {
      await expect(t.as(u, `insert into pet_profiles (household_id, name, pet_type) values ($1, 'Kopi', 'cat')`, [hh])).rejects.toThrow();
      await expect(t.as(u, `insert into pet_feeding_schedule (household_id, pet_id, feed_time, food, portion) values ($1, $2, '09:00', 'x', 'x')`, [hh, pet])).rejects.toThrow();
      await expect(t.as(u, `insert into pet_medications (household_id, pet_id, kind, name, next_due) values ($1, $2, 'medication', 'x', '2026-12-01')`, [hh, pet])).rejects.toThrow();
      expect(await t.as(u, `update pet_profiles set name = 'Hacked' where id = $1 returning id`, [pet])).toEqual([]);
      expect(await t.as(u, `update pet_feeding_schedule set portion = '5 cups' where id = $1 returning id`, [schedule])).toEqual([]);
      expect(await t.as(u, `delete from pet_profiles where id = $1 returning id`, [pet])).toEqual([]);
    }
  });

  it('lets the helper log Fed once per feed per day, only as herself', async () => {
    const rows = await t.as(helper, `insert into pet_feed_logs (household_id, schedule_id, fed_on) values ($1, $2, '2026-11-19') returning by_user`, [hh, schedule]);
    expect(rows).toEqual([{ by_user: helper }]);
    await expect(t.as(helper, `insert into pet_feed_logs (household_id, schedule_id, fed_on) values ($1, $2, '2026-11-19')`, [hh, schedule])).rejects.toThrow(/duplicate|unique/);
    await expect(t.as(helper, `insert into pet_feed_logs (household_id, schedule_id, fed_on, by_user) values ($1, $2, '2026-11-20', $3)`, [hh, schedule, owner])).rejects.toThrow();
    await expect(t.as(viewer, `insert into pet_feed_logs (household_id, schedule_id, fed_on) values ($1, $2, '2026-11-21')`, [hh, schedule])).rejects.toThrow();
  });

  it('lets carers log walks and health notes; viewers cannot', async () => {
    await t.as(helper, `insert into pet_care_logs (household_id, pet_id, duty, slot) values ($1, $2, 'walk', '07:30')`, [hh, pet]);
    await t.as(family, `insert into pet_care_logs (household_id, pet_id, duty, slot) values ($1, $2, 'walk', '18:30')`, [hh, pet]);
    await expect(t.as(helper, `insert into pet_care_logs (household_id, pet_id, duty, slot) values ($1, $2, 'walk', '25:00')`, [hh, pet])).rejects.toThrow();
    await expect(t.as(viewer, `insert into pet_care_logs (household_id, pet_id, duty) values ($1, $2, 'litter')`, [hh, pet])).rejects.toThrow();
    await t.as(helper, `insert into pet_health_notes (household_id, pet_id, symptom, note, lang) values ($1, $2, 'injury', 'Kaki berdarah', 'id')`, [hh, pet]);
    await expect(t.as(viewer, `insert into pet_health_notes (household_id, pet_id, symptom) values ($1, $2, 'vomiting')`, [hh, pet])).rejects.toThrow();
    expect(await t.as(viewer, `select symptom, note from pet_health_notes`)).toEqual([{ symptom: 'injury', note: 'Kaki berdarah' }]);
    expect(await t.as(viewer, `select count(*)::int as n from pet_care_logs`)).toEqual([{ n: 2 }]);
  });

  it('lets the helper tick off grooming, meds and vet visits but not change their settings', async () => {
    expect(await t.as(helper, `update pet_grooming set last_done = '2026-11-19' where id = $1 returning last_done::text`, [grooming]))
      .toEqual([{ last_done: '2026-11-19' }]);
    await expect(t.as(helper, `update pet_grooming set every_weeks = 52 where id = $1`, [grooming])).rejects.toThrow(/only employers/);
    expect(await t.as(helper, `update pet_medications set last_done = '2026-12-01', next_due = '2027-12-01' where id = $1 returning next_due::text`, [med]))
      .toEqual([{ next_due: '2027-12-01' }]);
    await expect(t.as(helper, `update pet_medications set name = 'x' where id = $1`, [med])).rejects.toThrow(/only employers/);
    expect(await t.as(helper, `update pet_appointments set done = true where id = $1 returning done`, [appt])).toEqual([{ done: true }]);
    await expect(t.as(helper, `update pet_appointments set clinic = 'Elsewhere' where id = $1`, [appt])).rejects.toThrow(/only employers/);
    expect(await t.as(viewer, `update pet_appointments set done = false where id = $1 returning id`, [appt])).toEqual([]);
    expect(await t.as(owner, `update pet_grooming set every_weeks = 3 where id = $1 returning every_weeks`, [grooming])).toEqual([{ every_weeks: 3 }]);
  });

  it('pins search_path on the carer guard and the carer check', async () => {
    const rows = await t.admin<{ proconfig: string[] | null }>(`select proconfig from pg_proc where proname in ('pet_guard_carer_update', 'is_pet_carer')`);
    expect(rows).toHaveLength(2);
    for (const r of rows) expect(r.proconfig).toContain('search_path=public');
  });

  it('isolates households completely', async () => {
    for (const u of [otherOwner, otherHelper]) {
      for (const table of ['pet_profiles', 'pet_feeding_schedule', 'pet_feed_logs', 'pet_care_logs', 'pet_grooming', 'pet_medications', 'pet_appointments', 'pet_health_notes']) {
        expect(await t.as(u, `select id from ${table}`)).toEqual([]);
      }
    }
    await expect(t.as(otherOwner, `insert into pet_profiles (household_id, name, pet_type) values ($1, 'Intruder', 'cat')`, [hh])).rejects.toThrow();
    await expect(t.as(otherHelper, `insert into pet_health_notes (household_id, pet_id, symptom) values ($1, $2, 'vomiting')`, [hh, pet])).rejects.toThrow();
    // A row in your own household cannot point at another household's pet.
    await expect(t.as(otherOwner, `insert into pet_grooming (household_id, pet_id, kind, every_weeks) values ($1, $2, 'bath', 2)`, [otherHh, pet])).rejects.toThrow(/foreign key/);
    await expect(t.as(otherHelper, `insert into pet_feed_logs (household_id, schedule_id, fed_on) values ($1, $2, '2030-01-01')`, [otherHh, schedule])).rejects.toThrow(/foreign key/);
    expect(await t.as(otherOwner, `delete from pet_profiles where id = $1 returning id`, [pet])).toEqual([]);
    await expect(t.anon('select id from pet_profiles')).rejects.toThrow();
  });

  it('lets the author undo her log and the employer delete a pet (cascading)', async () => {
    expect(await t.as(helper, `delete from pet_care_logs where slot = '18:30' returning id`)).toEqual([]);
    expect(await t.as(helper, `delete from pet_care_logs where slot = '07:30' returning slot`)).toEqual([{ slot: '07:30' }]);
    expect(await t.as(owner, `delete from pet_profiles where id = $1 returning id`, [pet])).toEqual([{ id: pet }]);
    expect(await t.admin(`select count(*)::int as n from pet_feed_logs`)).toEqual([{ n: 0 }]);
    expect(await t.admin(`select count(*)::int as n from pet_health_notes`)).toEqual([{ n: 0 }]);
  });
});
