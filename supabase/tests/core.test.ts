import { createTestDb, uid, type TestDb } from './harness';

describe('core: households, members, invites (RLS)', () => {
  let t: TestDb;
  const owner = uid(1);
  const helper = uid(2);
  const stranger = uid(3);
  let hh: string;

  beforeAll(async () => {
    t = await createTestDb();
    for (const u of [owner, helper, stranger]) await t.createUser(u);
    const [row] = await t.as<{ id: string }>(owner, `select public.create_household('Tan Family', 'Mei Ling') as id`);
    hh = row.id;
  });
  afterAll(async () => t?.close());

  it('makes the creator the owner', async () => {
    const rows = await t.as<{ role: string }>(owner, 'select role from household_members where household_id = $1', [hh]);
    expect(rows).toEqual([{ role: 'owner' }]);
  });

  it('hides the household from non-members and anon', async () => {
    expect(await t.as(stranger, 'select id from households')).toEqual([]);
    expect(await t.as(stranger, 'select id from household_members')).toEqual([]);
    await expect(t.anon('select id from households')).rejects.toThrow();
  });

  it('lets the owner invite a helper who joins with the invited role', async () => {
    const [inv] = await t.as<{ token: string }>(owner,
      `insert into household_invites (household_id, role, display_name, created_by) values ($1, 'helper', 'Siti', $2) returning token`,
      [hh, owner]);
    const [joined] = await t.as<{ id: string }>(helper, `select public.accept_invite($1, 'id') as id`, [inv.token]);
    expect(joined.id).toBe(hh);
    const me = await t.as<{ role: string; language: string }>(helper, 'select role, language from household_members where user_id = $1', [helper]);
    expect(me).toEqual([{ role: 'helper', language: 'id' }]);
  });

  it('rejects reusing an accepted invite', async () => {
    const [inv] = await t.admin<{ token: string }>('select token from household_invites limit 1');
    await expect(t.as(stranger, `select public.accept_invite($1)`, [inv.token])).rejects.toThrow(/invalid or expired/);
  });

  it('stops a helper from creating invites or promoting herself', async () => {
    await expect(t.as(helper,
      `insert into household_invites (household_id, role, display_name, created_by) values ($1, 'family', 'X', $2)`, [hh, helper]))
      .rejects.toThrow();
    await expect(t.as(helper, `update household_members set role = 'owner' where user_id = $1`, [helper])).rejects.toThrow();
  });

  it('lets a helper change her own language', async () => {
    const rows = await t.as<{ language: string }>(helper,
      `update household_members set language = 'my' where user_id = $1 returning language`, [helper]);
    expect(rows).toEqual([{ language: 'my' }]);
  });

  it('never lets the owner be deleted', async () => {
    const rows = await t.as(owner, 'delete from household_members where user_id = $1 returning id', [owner]);
    expect(rows).toEqual([]);
  });

  it('only the owner can rename the household', async () => {
    expect(await t.as(helper, `update households set name = 'Hacked' where id = $1 returning id`, [hh])).toEqual([]);
    expect(await t.as(owner, `update households set name = 'Tan Home' where id = $1 returning name`, [hh])).toEqual([{ name: 'Tan Home' }]);
  });
});
