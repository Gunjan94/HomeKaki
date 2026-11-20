import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { JourneyTarget } from '@/core/journey/JourneyTarget';
import { colors, radius, semantic, spacing } from '@/core/theme/tokens';
import { AppText, Button, Card, Icon, IconTile } from '@/core/ui';
import { useCareElderly } from '../store';

export const AMBULANCE = '995';

/** ME8 — one press tells every family member at once and puts 995 front and centre. */
export function NeedsHelpButton({ elderlyId }: { elderlyId: string }) {
  const { t } = useT('careElderly');
  const needsHelpNow = useCareElderly((s) => s.needsHelpNow);
  const [sent, setSent] = useState(false);
  if (sent) {
    return (
      <Card tone="danger" testID="ce-help-sent" style={styles.sent}>
        <View style={styles.sentHead}>
          <IconTile name="bell" tone="danger" />
          <View style={{ flex: 1, gap: 2 }}>
            <AppText variant="headline" color={semantic.danger.text}>{t('help.sent')}</AppText>
            <AppText variant="subhead">{t('help.ambulanceHint')}</AppText>
          </View>
        </View>
        <JourneyTarget id="elderly.call995" radius={radius.md}>
          <Button
            kind="danger"
            size="lg"
            block
            icon="phone"
            label={t('help.call995')}
            testID="ce-call-995"
            onPress={() => void Linking.openURL(`tel:${AMBULANCE}`)}
          />
        </JourneyTarget>
      </Card>
    );
  }
  return (
    <JourneyTarget id="elderly.helpNow" radius={radius.xl}>
      <Pressable
        testID="ce-needs-help"
        accessibilityRole="button"
        accessibilityLabel={t('help.button')}
        accessibilityHint={t('help.hint')}
        onPress={() => setSent(needsHelpNow(elderlyId).ok)}
        style={({ pressed }) => [styles.big, pressed && styles.pressed]}
      >
        <View style={styles.label}>
          <Icon name="sos" size={28} color="#FFFFFF" strokeWidth={2.2} />
          <AppText variant="title" color="#FFFFFF">{t('help.button')}</AppText>
        </View>
        <AppText variant="subhead" weight="medium" color="rgba(255,255,255,0.92)">{t('help.hint')}</AppText>
      </Pressable>
    </JourneyTarget>
  );
}

const styles = StyleSheet.create({
  big: {
    minHeight: 80, borderRadius: radius.xl, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: 2,
    shadowColor: colors.danger, shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 3,
  },
  label: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
  sent: { gap: spacing.md },
  sentHead: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
});
