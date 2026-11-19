import { can, isFamilyRole, type Action } from '@/core/session/permissions';
import { useSession } from '@/core/session/session-store';

/** Defence in depth: stores re-check the acting member's role, not just the UI. */
export function memberCan(memberId: string | undefined, action: Action): boolean {
  if (!memberId) return false;
  const member = useSession.getState().members.find((m) => m.id === memberId);
  return !!member && can(member.role, action);
}

export function memberLanguage(memberId: string | undefined): string {
  return useSession.getState().members.find((m) => m.id === memberId)?.language ?? 'en';
}

export function memberIsFamily(memberId: string | undefined): boolean {
  const member = useSession.getState().members.find((m) => m.id === memberId);
  return !!member && isFamilyRole(member.role);
}
