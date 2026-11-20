import { useShallow } from 'zustand/react/shallow';

import { useSession } from '@/core/session/session-store';
import { careEnabled } from '@/core/session/types';
import { ChildCareCard } from './components/ChildCard';
import { useCareChild } from './store';

/** This feature's cards on the Care tab: one per child. Null when the household has no child care. */
export function CareSection() {
  const enabled = useSession((s) => careEnabled(s.household, 'children'));
  const children = useCareChild(useShallow((s) => s.children));
  if (!enabled) return null;
  return children.map((c) => <ChildCareCard key={c.id} child={c} />);
}
