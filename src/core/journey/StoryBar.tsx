import { Pressable, StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { useSession } from '@/core/session/session-store';
import { colors, elevation, radius, ramp, spacing } from '@/core/theme/tokens';
import { AppText } from '@/core/ui/AppText';
import { Avatar } from '@/core/ui/Avatar';
import { Button } from '@/core/ui/Button';
import { Icon } from '@/core/ui/icons';
import { useSafeInsets } from '@/core/ui/use-safe-insets';
import { useActiveJourney, useJourney } from './store';

/** Journey overlay: step x/y, who you are now, the narration, and Back / Next / Exit. */
export function StoryBar({ bottomOffset = 92 }: { bottomOffset?: number }) {
  const { t } = useT();
  const active = useActiveJourney();
  const members = useSession((s) => s.members);
  const insets = useSafeInsets();
  const { next, back, exit } = useJourney.getState();
  if (!active) return null;
  const { journey, step, current } = active;
  const who = members.find((m) => m.id === current.persona);
  const last = step === journey.steps.length - 1;
  return (
    <View pointerEvents="box-none" style={[styles.host, { bottom: insets.bottom + bottomOffset }]}>
      <View style={styles.bar} testID="storybar" accessibilityLiveRegion="polite">
        <View style={styles.top}>
          <View style={styles.step}>
            <AppText variant="callout" weight="bold" tabular color={ramp.teal[700]}>
              {step + 1}/{journey.steps.length}
            </AppText>
          </View>
          {who ? (
            <View style={styles.who}>
              <Avatar name={who.displayName} role={who.role} size={32} />
              <View style={{ flexShrink: 1 }}>
                <AppText variant="subhead" weight="bold" numberOfLines={1}>{who.displayName}</AppText>
                <AppText variant="caption" muted numberOfLines={1}>{t(`roles.${who.role}`)}</AppText>
              </View>
            </View>
          ) : <View style={{ flex: 1 }} />}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('journey.exit')}
            hitSlop={8}
            onPress={exit}
            style={styles.exit}
            testID="storybar-exit"
          >
            <Icon name="x" size={20} color={ramp.sand[700]} />
          </Pressable>
        </View>
        <AppText variant="callout" color={ramp.sand[800]} accessibilityLabel={t('journey.stepOf', { current: step + 1, total: journey.steps.length })}>
          {t(current.narrationKey)}
        </AppText>
        <View style={styles.nav}>
          <Button kind="ghost" size="sm" icon="chev-l" label={t('actions.back')} onPress={back} disabled={step === 0} testID="storybar-back" />
          <Button size="sm" icon={last ? 'check' : 'arrow-r'} label={last ? t('journey.finish') : t('actions.next')} onPress={next} testID="storybar-next" />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: spacing.md, right: spacing.md, alignItems: 'center' },
  bar: {
    width: '100%', maxWidth: 560, backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, gap: spacing.sm,
    ...elevation[3],
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  step: { height: 32, paddingHorizontal: 10, borderRadius: 10, backgroundColor: ramp.teal[50], justifyContent: 'center' },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  exit: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: ramp.sand[100] },
  nav: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm },
});
