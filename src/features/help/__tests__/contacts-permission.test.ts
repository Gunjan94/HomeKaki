import { can } from '@/core/session/permissions';
import { canManageEmergencyContacts } from '../domain/contacts';

jest.mock('@/core/session/permissions', () => ({ ...jest.requireActual('@/core/session/permissions'), can: jest.fn(() => true) }));

describe('emergency contact permission', () => {
  it('follows the permissions table (help.configure) instead of hard-coded roles', () => {
    expect(canManageEmergencyContacts('family')).toBe(true);
    expect(can).toHaveBeenCalledWith('family', 'help.configure');
  });
});
