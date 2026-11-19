import { resetAllStores } from '@/core/data/persisted-store';
import { DEMO_HOUSEHOLD_ID, DEMO_IDS } from '@/core/demo/household-seed';
import { useHelpStore } from '../store';

describe('help store', () => {
  beforeEach(() => resetAllStores());

  it('seeds an extra contact for the demo household', () => {
    const { contacts } = useHelpStore.getState();
    expect(contacts.length).toBeGreaterThan(0);
    expect(contacts.every((c) => c.householdId === DEMO_HOUSEHOLD_ID)).toBe(true);
  });

  it('adds a valid contact immutably when an employer asks', () => {
    const before = useHelpStore.getState().contacts;
    const r = useHelpStore.getState().addContact('owner', DEMO_HOUSEHOLD_ID, { label: 'Clinic', phone: '6123 4567' });
    expect(r).toEqual({ ok: true });
    const after = useHelpStore.getState().contacts;
    expect(after).not.toBe(before);
    expect(after.at(-1)).toMatchObject({ label: 'Clinic', phone: '61234567', householdId: DEMO_HOUSEHOLD_ID });
  });

  it('rejects invalid input', () => {
    const r = useHelpStore.getState().addContact('owner', DEMO_HOUSEHOLD_ID, { label: '', phone: '1' });
    expect(r).toEqual({ ok: false, error: 'labelRequired' });
  });

  it('refuses writes from helper, family and viewer', () => {
    const n = useHelpStore.getState().contacts.length;
    for (const role of ['helper', 'family', 'viewer'] as const) {
      expect(useHelpStore.getState().addContact(role, DEMO_HOUSEHOLD_ID, { label: 'X', phone: '91234567' }))
        .toEqual({ ok: false, error: 'notAllowed' });
    }
    const id = useHelpStore.getState().contacts[0].id;
    useHelpStore.getState().removeContact('helper', id);
    expect(useHelpStore.getState().contacts).toHaveLength(n);
  });

  it('lets an employer remove a contact', () => {
    const id = useHelpStore.getState().contacts[0].id;
    useHelpStore.getState().removeContact('coEmployer', id);
    expect(useHelpStore.getState().contacts.find((c) => c.id === id)).toBeUndefined();
  });

  it('remembers the chosen embassy per member', () => {
    useHelpStore.getState().setNationality(DEMO_IDS.helper, 'philippines');
    expect(useHelpStore.getState().nationalityByMember[DEMO_IDS.helper]).toBe('philippines');
  });

  it('only shows contacts of the given household', () => {
    expect(useHelpStore.getState().contactsFor('other_hh')).toEqual([]);
    expect(useHelpStore.getState().contactsFor(DEMO_HOUSEHOLD_ID).length).toBeGreaterThan(0);
  });
});
