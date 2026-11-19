import { router } from 'expo-router';
import { useMemo } from 'react';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentMember } from '@/core/session/session-store';
import { AppText, Card } from '@/core/ui';
import { parseDateKey } from '../domain/dates';
import type { Actor } from '../store';

const NOBODY: Actor = { id: '', role: 'viewer' };

export function usePetAccess() {
  const me = useCurrentMember();
  const actor = useMemo<Actor>(() => (me ? { id: me.id, role: me.role } : NOBODY), [me]);
  return {
    actor,
    lang: me?.language ?? 'en',
    canConfigure: can(actor.role, 'care.configure'),
    canLog: can(actor.role, 'care.log') && !!me,
  };
}

/** Singapore-style day/month/year for a YYYY-MM-DD key. */
export function formatDateKey(key: string): string {
  const d = parseDateKey(key);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

export function go(href: string): void {
  router.push(href as never);
}

export function VetDisclaimer() {
  const { t } = useT('carePet');
  return (
    <Card tone="muted" testID="vet-disclaimer">
      <AppText variant="caption" muted>ℹ️ {t('disclaimer')}</AppText>
    </Card>
  );
}
