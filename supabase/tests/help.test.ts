import { createTestDb, uid, type TestDb } from './harness';

describe('help: emergency_contacts (RLS)', () => {
  let t: TestDb;
  const owner = uid(11);
  const coEmployer = uid(12);
  const helper = uid(13);
  const viewer = uid(14);
  const family = uid(15);
  const otherOwner = uid(16);
  let hh: string;
  let otherHh: string;
  let contactId: string;

  const join = (hhId: string, user: string, role: string) =>
    t.admin('insert into household_members (household_id, user_id, display_name, role) values ($1, $2, $3, $4)',
      [hhId, user, role, role]);

  const insert = (user: string, hhId: string, label = 'Neighbour', phone = '+6590001111') =>
    t.as<{ id: string }>(user,
      'insert into emergency_contacts (household_id, label, phone) values ($1, $2, $3) returning id', [hhId, label, phone]);

  beforeAll(async () => {
    t = await createTestDb();
    for (const u of [owner, coEmployer, helper, viewer, family, otherOwner]) await t.createUser(u);
    [{ id: hh }] = await t.as<{ id: string }>(owner, `select public.create_household('Tan Family', 'Mei Ling') as id`);
    [{ id: otherHh }] = await t.as<{ id: string }>(otherOwner, `select public.create_household('Lim Family', 'Lim') as id`);
    await join(hh, coEmployer, 'coEmployer');
    await join(hh, helper, 'helper');
    await join(hh, viewer, 'viewer');
    await join(hh, family, 'family');
    [{ id: contactId }] = await insert(owner, hh);
  });
  afterAll(async () => t?.close());

  it('lets the owner and co-employer add numbers', async () => {
    expect(await insert(coEmployer, hh, 'Clinic', '61234567')).toHaveLength(1);
  });

  it('lets every member of the household read them, including the helper and viewer', async () => {
    for (const u of [owner, coEmployer, family, helper, viewer]) {
      const rows = await t.as<{ label: string }>(u, 'select label from emergency_contacts order by label');
      expect(rows.map((r) => r.label)).toEqual(['Clinic', 'Neighbour']);
    }
  });

  it('stops helper, family and viewer from writing', async () => {
    for (const u of [helper, family, viewer]) {
      await expect(insert(u, hh)).rejects.toThrow();
      expect(await t.as(u, `update emergency_contacts set label = 'X' where id = $1 returning id`, [contactId])).toEqual([]);
      expect(await t.as(u, 'delete from emergency_contacts where id = $1 returning id', [contactId])).toEqual([]);
    }
  });

  it('isolates households from each other', async () => {
    expect(await t.as(otherOwner, 'select id from emergency_contacts')).toEqual([]);
    await expect(insert(otherOwner, hh)).rejects.toThrow();
    await expect(insert(owner, otherHh)).rejects.toThrow();
    expect(await t.as(otherOwner, 'delete from emergency_contacts where id = $1 returning id', [contactId])).toEqual([]);
    await expect(t.anon('select id from emergency_contacts')).rejects.toThrow();
  });

  it('cannot forge created_by', async () => {
    await expect(t.as(owner,
      'insert into emergency_contacts (household_id, label, phone, created_by) values ($1, $2, $3, $4)',
      [hh, 'Forged', '91234567', coEmployer])).rejects.toThrow();
  });

  it('rejects invalid phone numbers and empty labels', async () => {
    await expect(insert(owner, hh, 'Bad', '91-23')).rejects.toThrow();
    await expect(insert(owner, hh, '   ', '91234567')).rejects.toThrow();
  });

  it('lets an employer edit and remove a number', async () => {
    expect(await t.as(coEmployer, `update emergency_contacts set note = 'Has a spare key' where id = $1 returning note`, [contactId]))
      .toEqual([{ note: 'Has a spare key' }]);
    expect(await t.as(owner, 'delete from emergency_contacts where id = $1 returning id', [contactId])).toEqual([{ id: contactId }]);
  });
});
