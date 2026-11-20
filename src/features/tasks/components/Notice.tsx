import { StyleSheet, View } from 'react-native';

import { tones, spacing, radius, type Tone } from '@/core/theme/tokens';
import { AppText, Icon, type IconName } from '@/core/ui';

/** Inline tinted note inside a card or sheet ("Photo needed", "The family will be told"). */
export function Notice({ icon, tone = 'sand', text, testID }: { icon: IconName; tone?: Tone; text: string; testID?: string }) {
  const c = tones[tone];
  return (
    <View style={[styles.box, { backgroundColor: c.bg }]} testID={testID}>
      <Icon name={icon} size={20} color={c.fg} />
      <AppText variant="subhead" weight="medium" color={c.fg} style={styles.text}>{text}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md },
  text: { flex: 1 },
});
