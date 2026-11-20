import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, SlideInDown } from 'react-native-reanimated';
import { useSafeInsets } from './use-safe-insets';

import { useT } from '@/core/i18n';
import { colors, motion, radius, ramp, spacing, type Tone } from '@/core/theme/tokens';
import { AppText } from './AppText';
import { Icon, IconTile, type IconName } from './icons';

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: IconName;
  tone?: Tone;
  children: ReactNode;
  /** Pinned under the content (primary action). */
  footer?: ReactNode;
  testID?: string;
}

const ease = Easing.bezier(...motion.ease);

/** Bottom sheet over a warm scrim. Keep forms to ≤ 5 visible fields. */
export function Sheet({ visible, onClose, title, subtitle, icon, tone = 'teal', children, footer, testID }: SheetProps) {
  const { t } = useT();
  const insets = useSafeInsets();
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.View entering={FadeIn.duration(motion.scrimFade)} style={[StyleSheet.absoluteFill, styles.scrim]}>
          <Pressable
            style={styles.fill}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('actions.close')}
            testID={testID ? `${testID}-scrim` : 'sheet-scrim'}
          />
        </Animated.View>
        <Animated.View
          entering={SlideInDown.duration(motion.sheet).easing(ease)}
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.lg }]}
          accessibilityViewIsModal
          testID={testID}
        >
          <View style={styles.grab} />
          <View style={styles.head}>
            {icon ? <IconTile name={icon} tone={tone} /> : null}
            <View style={styles.headText}>
              <AppText variant="title" accessibilityRole="header">{title}</AppText>
              {subtitle ? <AppText variant="subhead" muted>{subtitle}</AppText> : null}
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t('actions.close')}
              hitSlop={8}
              style={styles.close}
              testID={testID ? `${testID}-close` : 'sheet-close'}
            >
              <Icon name="x" size={18} color={ramp.sand[700]} strokeWidth={2.2} />
            </Pressable>
          </View>
          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} keyboardShouldPersistTaps="handled" bounces={false}>
            {children}
          </ScrollView>
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scrim: { backgroundColor: colors.scrim },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '92%',
    backgroundColor: colors.surface, borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl,
    paddingTop: spacing.sm, paddingHorizontal: 20,
    shadowColor: ramp.sand[900], shadowOpacity: 0.18, shadowRadius: 20, shadowOffset: { width: 0, height: -10 }, elevation: 16,
  },
  grab: { width: 38, height: 5, borderRadius: 3, backgroundColor: ramp.sand[300], alignSelf: 'center', marginBottom: 14 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, marginBottom: spacing.lg },
  headText: { flex: 1, gap: 2 },
  close: { width: 36, height: 36, borderRadius: 18, backgroundColor: ramp.sand[100], alignItems: 'center', justifyContent: 'center' },
  body: { flexGrow: 0 },
  bodyContent: { gap: spacing.lg },
  footer: { paddingTop: spacing.lg },
});
