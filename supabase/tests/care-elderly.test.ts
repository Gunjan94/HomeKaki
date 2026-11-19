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
