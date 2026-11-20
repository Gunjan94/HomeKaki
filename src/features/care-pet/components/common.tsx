import { router } from 'expo-router';
import { useMemo } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentMember } from '@/core/session/session-store';
import { ramp, spacing } from '@/core/theme/tokens';
import { AppText, Card, Icon } from '@/core/ui';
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

export function callVet(phone: string): void {
  void Linking.openURL(`tel:${phone.replace(/[^\d+]/g, '')}`).catch(() => undefined);
}

/** Back to where the person came from; deep links fall back to their Care entry point. */
export function usePetBack(): { label: string; onBack: () => void } {
  const { t } = useT();
  const helper = useCurrentMember()?.role === 'helper';
  return {
    label: helper ? t('actions.back') : t('tabs.care'),
    onBack: () => {
      if (router.canGoBack?.()) router.back();
      else router.replace((helper ? '/' : '/care') as never);
    },
  };
}

export function VetDisclaimer() {
  const { t } = useT('carePet');
  return (
    <Card tone="muted" testID="vet-disclaimer">
      <View style={styles.row}>
        <Icon name="info" size={16} color={ramp.sand[500]} />
        <AppText variant="caption" muted style={styles.text}>{t('disclaimer')}</AppText>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  text: { flex: 1 },
});
