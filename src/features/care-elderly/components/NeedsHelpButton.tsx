import { useState } from 'react';
import { Linking, Pressable, StyleSheet } from 'react-native';

import { useT } from '@/core/i18n';
import { colors, minTouch, radius, spacing } from '@/core/theme/tokens';
import { AppText, Button, Card } from '@/core/ui';
import { useCareElderly } from '../store';

export const AMBULANCE = '995';

/** ME8 — one press tells every family member at once and puts 995 front and centre. */
export function NeedsHelpButton({ elderlyId }: { elderlyId: string }) {
  const { t } = useT('careElderly');
  const needsHelpNow = useCareElderly((s) => s.needsHelpNow);
  const [sent, setSent] = useState(false);
  return (
    <>
      <Pressable
        testID="ce-needs-help"
        accessibilityRole="button"
        accessibilityLabel={t('help.button')}
        accessibilityHint={t('help.hint')}
        onPress={() => setSent(needsHelpNow(elderlyId).ok)}
        style={({ pressed }) => [styles.big, pressed && { opacity: 0.85 }]}
      >
        <AppText variant="display" color="#fff">🚨 {t('help.button')}</AppText>
        <AppText variant="caption" color="#fff">{t('help.hint')}</AppText>
      </Pressable>
      {sent ? (
        <Card tone="danger" testID="ce-help-sent">
          <AppText variant="bodyLarge" bold>{t('help.sent')}</AppText>
          <AppText>{t('help.ambulanceHint')}</AppText>
          <Button
            kind="danger"
            icon="📞"
            label={t('help.call995')}
            testID="ce-call-995"
            onPress={() => void Linking.openURL(`tel:${AMBULANCE}`)}
          />
        </Card>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  big: {
    minHeight: minTouch * 2, borderRadius: radius.lg, backgroundColor: colors.danger, alignItems: 'center',
    justifyContent: 'center', padding: spacing.lg, gap: spacing.xs,
  },
});
