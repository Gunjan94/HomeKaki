import { createTestDb, uid, type TestDb } from './harness';

describe('care-elderly (RLS)', () => {
  let t: TestDb;
  const owner = uid(1);
  const helper = uid(2);
  const viewer = uid(3);
  const family = uid(4);
  const otherOwner = uid(5);
  let hh: string;
  let otherHh: string;
  let elder: string;
  let otherElder: string;
  let med: string;
  let appt: string;

  beforeAll(async () => {
    t = await createTestDb();
    for (const u of [owner, helper, viewer, family, otherOwner]) await t.createUser(u);
    [{ id: hh }] = await t.as<{ id: string }>(owner, `select public.create_household('Tan Family', 'Mei Ling') as id`);
    [{ id: otherHh }] = await t.as<{ id: string }>(otherOwner, `select public.create_household('Lim Family', 'Ah Boy') as id`);
    for (const [u, name, role] of [[helper, 'Siti', 'helper'], [viewer, 'Ah Ma', 'viewer'], [family, 'Wei', 'family']]) {
      await t.admin(`insert into household_members (household_id, user_id, display_name, role) values ($1, $2, $3, $4)`, [hh, u, name, role]);
    }
    [{ id: elder }] = await t.as<{ id: string }>(owner,
      `insert into elderly_profiles (household_id, name, conditions, diet) values ($1, 'Ah Ma', '{diabetes}', '{lowSugar}') returning id`, [hh]);
    [{ id: otherElder }] = await t.as<{ id: string }>(otherOwner,
      `insert into elderly_profiles (household_id, name) values ($1, 'Ah Gong') returning id`, [otherHh]);
    [{ id: med }] = await t.as<{ id: string }>(owner,
      `insert into medications (household_id, elderly_id, name, times, stock, units_per_dose, low_at)
       values ($1, $2, 'Metformin', '{08:00,20:00}', 10, 2, 4) returning id`, [hh, elder]);
    [{ id: appt }] = await t.as<{ id: string }>(owner,
      `insert into care_appointments (household_id, elderly_id, title, starts_at, checklist)
       values ($1, $2, 'Polyclinic review', now() + interval '3 days', '[{"key":"nric","done":false}]') returning id`, [hh, elder]);
  });
  afterAll(async () => t?.close());

  it('isolates households: strangers and anon see nothing', async () => {
    expect(await t.as(otherOwner, 'select id from elderly_profiles')).toEqual([{ id: otherElder }]);
    expect(await t.as(otherOwner, 'select id from medications')).toEqual([]);
    expect(await t.as(otherOwner, 'select id from care_appointments')).toEqual([]);
    await expect(t.anon('select id from elderly_profiles')).rejects.toThrow();
    await expect(t.anon('select id from health_readings')).rejects.toThrow();
  });

  it('stops a stranger writing into another household', async () => {
    await expect(t.as(otherOwner,
      `insert into health_readings (household_id, elderly_id, kind, value) values ($1, $2, 'glucose', 6)`, [hh, elder]))
      .rejects.toThrow();
    await expect(t.as(otherOwner, `select public.record_dose_given($1, now())`, [med])).rejects.toThrow(/not allowed/);
    expect(await t.as(otherOwner, `update medications set stock = 0 where id = $1 returning id`, [med])).toEqual([]);
  });

  it('cannot attach a log to an elder from another household', async () => {
    await expect(t.as(otherOwner,
      `insert into health_readings (household_id, elderly_id, kind, value) values ($1, $2, 'glucose', 6)`, [otherHh, elder]))
      .rejects.toThrow();
  });

  it('every member, including the viewer, can read the profile', async () => {
    for (const u of [helper, viewer, family]) {
      expect(await t.as(u, 'select name from elderly_profiles')).toEqual([{ name: 'Ah Ma' }]);
    }
  });

  it('only employers configure profiles, thresholds and medicines', async () => {
    for (const u of [helper, family, viewer]) {
      await expect(t.as(u, `insert into elderly_profiles (household_id, name) values ($1, 'X')`, [hh])).rejects.toThrow();
      await expect(t.as(u, `insert into medications (household_id, elderly_id, name) values ($1, $2, 'X')`, [hh, elder])).rejects.toThrow();
      expect(await t.as(u, `update elderly_profiles set thresholds = '{"glucose":{"max":20}}' where id = $1 returning id`, [elder])).toEqual([]);
      expect(await t.as(u, `update medications set stock = 99 where id = $1 returning id`, [med])).toEqual([]);
      expect(await t.as(u, `delete from medications where id = $1 returning id`, [med])).toEqual([]);
    }
    const rows = await t.as<{ thresholds: unknown }>(owner,
      `update elderly_profiles set thresholds = '{"glucose":{"min":4,"max":8}}' where id = $1 returning thresholds`, [elder]);
    expect(rows).toEqual([{ thresholds: { glucose: { min: 4, max: 8 } } }]);
  });

  it('a helper records a dose given and stock goes down', async () => {
    const [dose] = await t.as<{ given_by: string }>(helper,
      `select (public.record_dose_given($1, '2026-11-19T08:00:00+08:00')).given_by`, [med]);
    expect(dose.given_by).toBe(helper);
    expect(await t.as(helper, 'select stock from medications where id = $1', [med])).toEqual([{ stock: 8 }]);
    await expect(t.as(helper, `select public.record_dose_given($1, '2026-11-19T08:00:00+08:00')`, [med])).rejects.toThrow();
  });

  it('a helper can undo her own dose but the viewer cannot record one', async () => {
    await expect(t.as(viewer, `select public.record_dose_given($1, now())`, [med])).rejects.toThrow(/not allowed/);
    await expect(t.as(viewer,
      `insert into medication_doses (household_id, medication_id, scheduled_for) values ($1, $2, now())`, [hh, med])).rejects.toThrow();
    expect(await t.as(viewer, 'delete from medication_doses returning id')).toEqual([]);
    expect(await t.as(helper, 'delete from medication_doses returning id')).toHaveLength(1);
  });

  it('a helper can report low stock without editing the medicine', async () => {
    await t.as(helper, `select public.request_medication_restock($1)`, [med]);
    const [row] = await t.as<{ restock_requested_at: unknown }>(owner, 'select restock_requested_at from medications where id = $1', [med]);
    expect(row.restock_requested_at).not.toBeNull();
    await expect(t.as(viewer, `select public.request_medication_restock($1)`, [med])).rejects.toThrow(/not allowed/);
  });

  it('helper and family log meals, readings and wellbeing as themselves; viewer cannot', async () => {
    for (const u of [helper, family]) {
      await t.as(u, `insert into meal_fluid_logs (household_id, elderly_id, kind, amount_ml) values ($1, $2, 'fluid', 250)`, [hh, elder]);
      await t.as(u, `insert into health_readings (household_id, elderly_id, kind, value, value2) values ($1, $2, 'bp', 130, 85)`, [hh, elder]);
    }
    await t.as(helper, `insert into wellbeing_checks (household_id, elderly_id, day, mood, sleep, appetite) values ($1, $2, '2026-11-19', 3, 2, 2)`, [hh, elder]);
    await expect(t.as(helper,
      `insert into health_readings (household_id, elderly_id, kind, value, logged_by) values ($1, $2, 'glucose', 6, $3)`, [hh, elder, family]))
      .rejects.toThrow();
    for (const sql of [
      `insert into meal_fluid_logs (household_id, elderly_id, kind) values ($1, $2, 'meal')`,
      `insert into health_readings (household_id, elderly_id, kind, value) values ($1, $2, 'glucose', 6)`,
      `insert into wellbeing_checks (household_id, elderly_id, day, mood) values ($1, $2, '2026-11-20', 1)`,
    ]) {
      await expect(t.as(viewer, sql, [hh, elder])).rejects.toThrow();
    }
    expect(await t.as(viewer, 'select id from health_readings')).toHaveLength(2);
  });

  it('a helper cannot edit someone else\'s reading; employer can delete any', async () => {
    expect(await t.as(helper, `update health_readings set value = 1 where logged_by = $1 returning id`, [family])).toEqual([]);
    expect(await t.as(viewer, 'delete from health_readings returning id')).toEqual([]);
    expect(await t.as(owner, `delete from health_readings where logged_by = $1 returning id`, [family])).toHaveLength(1);
  });

  it("a helper cannot overwrite a family member's wellbeing check", async () => {
    const [{ id }] = await t.as<{ id: string }>(family,
      `insert into wellbeing_checks (household_id, elderly_id, day, mood, incident) values ($1, $2, '2026-11-21', 1, 'fall') returning id`, [hh, elder]);
    expect(await t.as(helper, `update wellbeing_checks set incident = null, logged_by = $2 where id = $1 returning id`, [id, helper])).toEqual([]);
    expect(await t.as(family, `update wellbeing_checks set note = 'Slipped in bathroom' where id = $1 returning incident`, [id])).toEqual([{ incident: 'fall' }]);
    expect(await t.as(owner, `update wellbeing_checks set mood = 2, logged_by = $2 where id = $1 returning mood`, [id, owner])).toEqual([{ mood: 2 }]);
  });

  it('doses are logged only through record_dose_given, and never for an inactive medicine', async () => {
    await expect(t.as(helper,
      `insert into medication_doses (household_id, medication_id, scheduled_for) values ($1, $2, '2026-11-19T20:00:00+08:00')`, [hh, med]))
      .rejects.toThrow(/permission denied/);
    const [{ id: old }] = await t.as<{ id: string }>(owner,
      `insert into medications (household_id, elderly_id, name, stock, active) values ($1, $2, 'Old pill', 5, false) returning id`, [hh, elder]);
    await expect(t.as(helper, `select public.record_dose_given($1, now())`, [old])).rejects.toThrow(/not allowed/);
  });

  it('cannot link an elder to a member of another household', async () => {
    const [{ id: foreignMember }] = await t.admin<{ id: string }>('select id from household_members where user_id = $1', [otherOwner]);
    await expect(t.as(owner, `insert into elderly_profiles (household_id, name, member_id) values ($1, 'Spy', $2)`, [hh, foreignMember]))
      .rejects.toThrow(/foreign key/);
    const [{ id: ownMember }] = await t.admin<{ id: string }>('select id from household_members where user_id = $1', [viewer]);
    expect(await t.as(owner, `insert into elderly_profiles (household_id, name, member_id) values ($1, 'Ah Ma (self)', $2) returning id`, [hh, ownMember]))
      .toHaveLength(1);
    await t.admin(`delete from elderly_profiles where name = 'Ah Ma (self)'`);
  });

  it('only stores bounded household storage paths as photos', async () => {
    for (const bad of ['https://evil.example/x.png', `${otherHh}/elderly/x.jpg`, `${hh}/${'a'.repeat(2000)}`]) {
      await expect(t.as(owner, `update elderly_profiles set photo_url = $2 where id = $1`, [elder, bad])).rejects.toThrow(/check constraint/);
      await expect(t.as(owner, `update medications set photo_url = $2 where id = $1`, [med, bad])).rejects.toThrow(/check constraint/);
    }
    expect(await t.as(owner, `update medications set photo_url = $2 where id = $1 returning id`, [med, `${hh}/meds/metformin.jpg`])).toHaveLength(1);
  });

  it('bounds list sizes and reading values', async () => {
    await expect(t.as(owner, `update elderly_profiles set conditions = array_fill('x'::text, array[21]) where id = $1`, [elder])).rejects.toThrow(/check constraint/);
    await expect(t.as(owner, `update elderly_profiles set allergies = array_fill('x'::text, array[21]) where id = $1`, [elder])).rejects.toThrow(/check constraint/);
    await expect(t.as(owner, `update elderly_profiles set diet = array_fill('x'::text, array[21]) where id = $1`, [elder])).rejects.toThrow(/check constraint/);
    for (const [kind, value, value2] of [['glucose', 500, null], ['bp', 130, 900], ['bp', 130, null], ['temperature', 99, null], ['spo2', 120, null], ['weight', 60, 10]] as const) {
      await expect(t.as(helper, `insert into health_readings (household_id, elderly_id, kind, value, value2) values ($1, $2, $3, $4, $5)`,
        [hh, elder, kind, value, value2])).rejects.toThrow(/check constraint/);
    }
    await expect(t.as(helper, `select public.update_appointment_progress($1, (select jsonb_agg(jsonb_build_object('key', i, 'done', false)) from generate_series(1, 31) i))`, [appt]))
      .rejects.toThrow(/check constraint/);
  });

  it('helpers tick the appointment checklist but cannot reschedule it', async () => {
    await t.as(helper, `select public.update_appointment_progress($1, '[{"key":"nric","done":true}]', true)`, [appt]);
    const [row] = await t.as<{ checklist: unknown; attended_at: unknown }>(viewer,
      'select checklist, attended_at from care_appointments where id = $1', [appt]);
    expect(row.checklist).toEqual([{ key: 'nric', done: true }]);
    expect(row.attended_at).not.toBeNull();
    expect(await t.as(helper, `update care_appointments set starts_at = now() where id = $1 returning id`, [appt])).toEqual([]);
    await expect(t.as(helper,
      `insert into care_appointments (household_id, elderly_id, title, starts_at) values ($1, $2, 'X', now())`, [hh, elder])).rejects.toThrow();
    await expect(t.as(viewer, `select public.update_appointment_progress($1, '[]')`, [appt])).rejects.toThrow(/not allowed/);
  });

  it('deleting the profile cascades to all care data', async () => {
    expect(await t.as(helper, 'delete from elderly_profiles where id = $1 returning id', [elder])).toEqual([]);
    await t.as(owner, 'delete from elderly_profiles where id = $1', [elder]);
    for (const table of ['medications', 'medication_doses', 'meal_fluid_logs', 'health_readings', 'care_appointments', 'wellbeing_checks']) {
      expect(await t.admin(`select id from ${table} where household_id = $1`, [hh])).toEqual([]);
    }
  });
});
