import { StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { spacing } from '@/core/theme/tokens';
import { AppText, Avatar, Chip, TranslatedText } from '@/core/ui';
import type { ElderlyProfile } from '../domain/types';

/** Avatar, name, conditions and the three things everyone must know: allergies, diet, mobility. */
export function ElderlyHeader({ profile }: { profile: ElderlyProfile }) {
  const { t } = useT('careElderly');
  const diet = profile.diets.filter((d) => d !== 'other').map((d) => t(`diets.${d}`)).join(' · ');
  return (
    <View style={styles.wrap} testID="ce-header">
      <View style={styles.row}>
        <Avatar name={profile.name} role="viewer" size={64} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText variant="title1" accessibilityRole="header">{profile.name}</AppText>
          {profile.conditions.length ? (
            <TranslatedText text={profile.conditions.join(' · ')} lang={profile.lang} variant="subhead" muted />
          ) : null}
        </View>
      </View>
      {profile.allergies.length || diet || profile.mobilityAids.length ? (
        <View style={styles.chips}>
          {profile.allergies.map((a) => (
            <Chip key={a} tone="danger" icon="alert" label={t('ui.allergy', { name: a })} testID={`ce-allergy-${a}`} />
          ))}
          {diet ? <Chip tone="sand" icon="utensils" label={diet} /> : null}
          {profile.mobilityAids.map((m) => <Chip key={m} tone="sand" icon="walk" label={m} />)}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
