import { can, isFamilyRole } from '@/core/session/permissions';

describe('permissions', () => {
  it('lets helpers complete tasks and raise requests but not create tasks', () => {
    expect(can('helper', 'tasks.complete')).toBe(true);
    expect(can('helper', 'requests.create')).toBe(true);
    expect(can('helper', 'tasks.create')).toBe(false);
    expect(can('helper', 'pettyCash.approve')).toBe(false);
  });
  it('gives viewers no write access at all', () => {
    expect(can('viewer', 'tasks.create')).toBe(false);
    expect(can('viewer', 'care.log')).toBe(false);
  });
  it('reserves member removal and household management for the owner', () => {
    expect(can('owner', 'members.remove')).toBe(true);
    expect(can('coEmployer', 'members.remove')).toBe(false);
    expect(can('family', 'household.manage')).toBe(false);
  });
  it('only the helper owns private notes', () => {
    expect(can('helper', 'privateNotes.own')).toBe(true);
    expect(can('owner', 'privateNotes.own')).toBe(false);
  });
  it('classifies family roles', () => {
    expect(isFamilyRole('owner')).toBe(true);
    expect(isFamilyRole('family')).toBe(true);
    expect(isFamilyRole('helper')).toBe(false);
    expect(isFamilyRole('viewer')).toBe(false);
  });
});
