import { router } from 'expo-router';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { AppText, Card, Pill, Row } from '@/core/ui';
import { ageOf, type Child } from '../domain/profile';

export function ChildCard({ child, subtitle }: { child: Child; subtitle?: string }) {
  const { t } = useT('careChild');
  const age = ageOf(child.dateOfBirth, todayKey());
  return (
    <Card onPress={() => router.push(`/care-child/${child.id}`)} accessibilityLabel={t('list.open', { name: child.name })}>
      <Row gap={12}>
        <AppText style={{ fontSize: 36 }}>{child.avatarEmoji}</AppText>
        <AppText variant="title" style={{ flex: 1 }}>{child.name}</AppText>
        <AppText muted>{t('age', age)}</AppText>
      </Row>
      {child.school ? <AppText muted>{[child.school, child.className].filter(Boolean).join(' · ')}</AppText> : null}
      {child.allergies.length ? <Pill tone="danger" label={t('profile.allergyBadge', { allergens: child.allergies.join(', ') })} /> : null}
      {subtitle ? <AppText variant="caption" muted>{subtitle}</AppText> : null}
    </Card>
  );
}
