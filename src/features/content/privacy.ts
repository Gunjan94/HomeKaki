import { useTranslationFeedback } from './feedback/store';
import { useNotificationPrefs } from './notifications/prefs-store';

/** O2 — drop everything the content feature keeps about a member whose account is deleted. */
export function wipeContentMember(memberId: string): void {
  useTranslationFeedback.getState().wipeMember(memberId);
  useNotificationPrefs.getState().wipeMember(memberId);
}
