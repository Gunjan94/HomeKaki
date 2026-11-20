import { StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { spacing } from '@/core/theme/tokens';
import { AppText, Avatar, Chip } from '@/core/ui';
import type { Child } from '../domain/profile';

export function childSubtitle(child: Child): string {
  return [child.className, child.school].filter(Boolean).join(' · ');
}

/** Avatar, name, school line and the safety chips (allergies, diet) above the segments. */
export function ChildHeader({ child }: { child: Child }) {
  const { t } = useT('careChild');
  const subtitle = childSubtitle(child);
  return (
    <View style={styles.wrap} testID="cc-header">
      <View style={styles.row}>
        <Avatar name={child.name} role="family" size={64} />
        <View style={styles.text}>
          <AppText variant="title1" accessibilityRole="header">{child.name}</AppText>
          {subtitle ? <AppText variant="subhead" muted>{subtitle}</AppText> : null}
        </View>
      </View>
      {child.allergies.length || child.diet ? (
        <View style={styles.chips}>
          {child.allergies.length ? (
            <Chip icon="alert" tone="danger" label={t('profile.allergyBadge', { allergens: child.allergies.join(', ') })} />
          ) : null}
          {child.diet ? <Chip icon="utensils" tone="sand" label={child.diet} /> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  text: { flex: 1, gap: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
