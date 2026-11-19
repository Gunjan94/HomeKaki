import { ROLES, type Role } from '@/core/session/types';

export type PrivacyTopicId =
  | 'tasks' | 'shopping' | 'careLogs' | 'pettyCash' | 'restDays' | 'contacts' | 'privateNotes';

export interface PrivacyTopic {
  readonly id: PrivacyTopicId;
  readonly whoSees: readonly Role[];
}

/** Who inside the household can see each kind of data. Nothing is shared outside the household. */
export const PRIVACY_TOPICS: readonly PrivacyTopic[] = [
  { id: 'tasks', whoSees: ROLES },
  { id: 'shopping', whoSees: ROLES },
  { id: 'careLogs', whoSees: ROLES },
  { id: 'contacts', whoSees: ROLES },
  { id: 'restDays', whoSees: ['owner', 'coEmployer', 'family', 'helper'] },
  { id: 'pettyCash', whoSees: ['owner', 'coEmployer', 'helper'] },
  { id: 'privateNotes', whoSees: ['helper'] },
];

export const NEVER_COLLECTED = ['location', 'hiddenMonitoring', 'phoneContents', 'helpUsage'] as const;

export function whoCanSee(topic: PrivacyTopicId): readonly Role[] {
  return PRIVACY_TOPICS.find((p) => p.id === topic)?.whoSees ?? [];
}

export function topicsVisibleTo(role: Role): PrivacyTopicId[] {
  return PRIVACY_TOPICS.filter((p) => p.whoSees.includes(role)).map((p) => p.id);
}
