import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming,
} from 'react-native-reanimated';

import { useT } from '@/core/i18n';
import { colors, helperMinTouch, motion, ramp, semantic, spacing, type Tone } from '@/core/theme/tokens';
import { AppText } from './AppText';
import { Glyph, Icon, IconTile, isIconName, type IconLike } from './icons';

export type TimelineStatus = 'todo' | 'done' | 'late';

export interface TimelineRowProps {
  title: string;
  /** Set when the title is user-written; shows the small translated marker. */
  translated?: boolean;
  time?: string;
  subtitle?: string;
  icon: IconLike;
  tone?: Tone;
  status?: TimelineStatus;
  /** Chips under the subtitle (Late, Urgent, Can't do · reason…). */
  meta?: ReactNode;
  onPress?: () => void;
  /** Called after the check pops and the row collapses (instantly with reduce-motion). Omit for rows that can't be ticked here. */
  onComplete?: () => void;
  completeLabel?: string;
  testID?: string;
}

const ease = Easing.bezier(...motion.ease);
export const COMPLETE_DELAY_MS = motion.rowCollapseDelay + motion.rowCollapse;

/** One Today row: icon tile, title, time · subtitle, and a single round check that pops, then the row folds away. */
export function TimelineRow({
  title, translated, time, subtitle, icon, tone = 'teal', status = 'todo', meta, onPress, onComplete, completeLabel, testID,
}: TimelineRowProps) {
  const { t } = useT();
  const reduceMotion = useReducedMotion();
  const [completing, setCompleting] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const height = useSharedValue(-1);
  const full = useSharedValue(0);
  const pop = useSharedValue(1);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const done = status === 'done' || completing;
  const late = status === 'late' && !completing;

  const complete = () => {
    if (!onComplete || done) return;
    if (reduceMotion) {
      onComplete();
      return;
    }
    setCompleting(true);
    pop.set(withSequence(
      withTiming(0.6, { duration: 0 }),
      withTiming(1.15, { duration: motion.checkPop * 0.6, easing: ease }),
      withTiming(1, { duration: motion.checkPop * 0.4, easing: ease }),
    ));
    height.set(withSequence(
      withTiming(full.get(), { duration: 0 }),
      withDelay(motion.rowCollapseDelay, withTiming(0, { duration: motion.rowCollapse, easing: ease })),
    ));
    timer.current = setTimeout(onComplete, COMPLETE_DELAY_MS);
  };

  const collapse = useAnimatedStyle(() =>
    height.value < 0 ? {} : { height: height.value, opacity: full.value ? height.value / full.value : 1, overflow: 'hidden' },
  );
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  const tile = isIconName(icon) ? (
    <IconTile name={icon} tone={tone} muted={done} />
  ) : (
    <View style={styles.emoji}><Glyph icon={icon} size={26} /></View>
  );

  return (
    <Animated.View style={collapse} testID={testID}>
      <View
        style={[styles.row, late && styles.late]}
        onLayout={(e) => {
          if (!completing) full.set(e.nativeEvent.layout.height);
        }}
      >
        {late ? <View style={styles.lateBar} /> : null}
        <Pressable
          style={styles.main}
          onPress={onPress}
          disabled={!onPress}
          accessibilityRole={onPress ? 'button' : undefined}
          accessibilityLabel={onPress ? [time, title, subtitle].filter(Boolean).join(', ') : undefined}
          testID={testID ? `${testID}-open` : undefined}
        >
          {tile}
          <View style={styles.text}>
            <AppText variant="headline" numberOfLines={2} style={done ? styles.doneTitle : undefined}>
              {title}
            </AppText>
            {time || subtitle ? (
              <View style={styles.subRow}>
                <AppText variant="subhead" muted numberOfLines={2} style={styles.shrink}>
                  {time ? <AppText variant="subhead" weight="semibold" tabular color={ramp.sand[700]}>{time}</AppText> : null}
                  {time && subtitle ? ' · ' : ''}
                  {subtitle}
                </AppText>
                {translated ? <Icon name="translate" size={13} color={colors.textTertiary} /> : null}
              </View>
            ) : null}
            {meta ? <View style={styles.meta}>{meta}</View> : null}
          </View>
        </Pressable>
        {onComplete || status === 'done' ? (
          <Pressable
            onPress={complete}
            disabled={done}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: done, disabled: done }}
            accessibilityLabel={`${completeLabel ?? t('actions.done')}: ${title}`}
            style={styles.check}
            testID={testID ? `${testID}-check` : undefined}
          >
            <Animated.View style={[styles.ring, late && styles.ringLate, done && styles.ringDone, popStyle]}>
              {done ? <Icon name="check" size={20} color="#FFFFFF" strokeWidth={2.6} /> : null}
            </Animated.View>
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md, paddingLeft: 14, paddingRight: spacing.sm, minHeight: 72 },
  late: { backgroundColor: semantic.danger.tint },
  lateBar: { position: 'absolute', left: 0, top: 12, bottom: 12, width: 3, borderTopRightRadius: 3, borderBottomRightRadius: 3, backgroundColor: semantic.danger.fill },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: helperMinTouch },
  emoji: { width: 44, alignItems: 'center' },
  text: { flex: 1, minWidth: 0 },
  doneTitle: { color: colors.textMuted, textDecorationLine: 'line-through', textDecorationColor: ramp.sand[400] },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  shrink: { flexShrink: 1 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  check: { width: helperMinTouch, height: helperMinTouch, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: ramp.teal[300], alignItems: 'center', justifyContent: 'center' },
  ringLate: { borderColor: semantic.danger.fill },
  ringDone: { backgroundColor: ramp.teal[600], borderColor: ramp.teal[600] },
});
