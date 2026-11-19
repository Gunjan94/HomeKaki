import {
  findUsableInvite, formatCode, generateInviteCode, INVITE_CODE_LENGTH, inviteDraftSchema, inviteLink, inviteMessage,
  inviteStatus, isWellFormedCode, makeInvite, normalizeCode,
} from '../domain/invite';

const now = new Date('2026-11-19T10:00:00.000Z');

describe('invites (A4)', () => {
  it('generates unambiguous codes of fixed length', () => {
    const code = generateInviteCode();
    expect(code).toHaveLength(INVITE_CODE_LENGTH);
    expect(code).not.toMatch(/[01OIL]/);
    expect(generateInviteCode(() => 0)).toBe('22222222');
    expect(generateInviteCode(() => 0.9999)).toBe('ZZZZZZZZ');
  });

  it('normalises and checks typed codes', () => {
    expect(normalizeCode(' abcd-2345 ')).toBe('ABCD2345');
    expect(isWellFormedCode('abcd-2345')).toBe(true);
    expect(isWellFormedCode('ABCD-0000')).toBe(false);
    expect(isWellFormedCode('ABC')).toBe(false);
  });

  it('builds links, formatted codes and a share message', () => {
    expect(inviteLink('ABCD2345')).toBe('homekaki://household/join?code=ABCD2345');
    expect(formatCode('ABCD2345')).toBe('ABCD-2345');
    const inv = makeInvite({ role: 'helper', displayName: 'Siti' }, { code: 'ABCD2345', householdId: 'hh', createdBy: 'm', now });
    expect(inviteMessage(inv, 'Join us', 'Code')).toBe('Join us\nCode: ABCD-2345\nhomekaki://household/join?code=ABCD2345');
  });

  it('expires after 7 days and can be accepted once', () => {
    const inv = makeInvite({ role: 'family', displayName: 'Ethan' }, { code: 'ABCD2345', householdId: 'hh', createdBy: 'm', now });
    expect(inv.expiresAt).toBe('2026-11-26T10:00:00.000Z');
    expect(inviteStatus(inv, now)).toBe('pending');
    expect(inviteStatus(inv, new Date('2026-11-26T10:00:00.000Z'))).toBe('expired');
    expect(inviteStatus({ ...inv, acceptedAt: now.toISOString() }, now)).toBe('accepted');
    expect(findUsableInvite([inv], 'abcd-2345', now)).toBe(inv);
    expect(findUsableInvite([{ ...inv, acceptedAt: now.toISOString() }], 'ABCD2345', now)).toBeUndefined();
  });

  it('never allows inviting an owner', () => {
    expect(inviteDraftSchema.safeParse({ role: 'owner', displayName: 'X' }).success).toBe(false);
    expect(inviteDraftSchema.safeParse({ role: 'viewer', displayName: ' ' }).success).toBe(false);
    expect(inviteDraftSchema.safeParse({ role: 'viewer', displayName: 'Ah Ma' }).success).toBe(true);
  });
});
