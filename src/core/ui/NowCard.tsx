import { Pressable, StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { ramp, spacing } from '@/core/theme/tokens';
import { AppText } from './AppText';
import { Button } from './Button';
import { HeroSurface } from './HeroSurface';
import { Icon, type IconName } from './icons';
import { TranslatedText } from './TranslatedText';

export interface NowCardNext {
  time?: string;
  title: string;
  onPress?: () => void;
}

export interface NowCardProps {
  title: string;
  /** Language of a user-written title (adds the translated marker). */
  titleLang?: string;
  subtitle?: string;
  time?: string;
  late?: boolean;
  icon?: IconName;
  actionLabel: string;
  actionIcon?: IconName;
  onAction: () => void;
  /** Opens the item's other answers (Can't do / Need help / Need item). */
  onMore?: () => void;
  onPress?: () => void;
  next?: NowCardNext;
  testID?: string;
}

/** Helper Today hero: the one thing to do now, one big action, and what comes next. */
export function NowCard({
  title, titleLang, subtitle, time, late, icon, actionLabel, actionIcon = 'check', onAction, onMore, onPress, next, testID = 'now-card',
}: NowCardProps) {
  const { t } = useT();
  const label = `${late ? t('ui.late') : t('ui.now')}${time ? ` · ${time}` : ''}`;
  return (
    <HeroSurface testID={testID}>
      <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={onPress ? title : undefined}>
        <View style={styles.top}>
          <View style={[styles.lab, late && styles.labLate]}>
            <Icon name={late ? 'alert' : 'clock'} size={14} color="#FFFFFF" strokeWidth={2.2} />
            <AppText variant="caption" weight="bold" color="#FFFFFF" tabular style={styles.labText}>{label}</AppText>
          </View>
          {icon ? (
            <View style={styles.tile}><Icon name={icon} color="#FFFFFF" /></View>
          ) : null}
        </View>
        {titleLang ? (
          <TranslatedText text={title} lang={titleLang} variant="title" color="#FFFFFF" linkColor={ramp.teal[100]} style={styles.title} />
        ) : (
          <AppText variant="title" color="#FFFFFF" style={styles.title}>{title}</AppText>
        )}
        {subtitle ? <AppText variant="callout" weight="regular" color="rgba(255,255,255,0.86)">{subtitle}</AppText> : null}
      </Pressable>
      <View style={styles.acts}>
        <Button kind="white" size="lg" label={actionLabel} icon={actionIcon} onPress={onAction} style={styles.primary} testID={`${testID}-action`} />
        {onMore ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('ui.moreOptions')}
            onPress={onMore}
            style={({ pressed }) => [styles.more, pressed && { opacity: 0.8 }]}
            testID={`${testID}-more`}
          >
            <Icon name="more" color="#FFFFFF" />
          </Pressable>
        ) : null}
      </View>
      {next ? (
        <Pressable
          accessibilityRole={next.onPress ? 'button' : undefined}
          onPress={next.onPress}
          disabled={!next.onPress}
          style={styles.next}
          testID={`${testID}-next`}
        >
          <AppText variant="subhead" color="rgba(255,255,255,0.9)" style={styles.flex} numberOfLines={2}>
            {t('ui.next')}{' '}
            {next.time ? <AppText variant="subhead" weight="bold" color="#FFFFFF" tabular>{next.time}</AppText> : null}
            {next.time ? ' · ' : ''}
            {next.title}
          </AppText>
          {next.onPress ? <Icon name="chev-r" size={18} color="#FFFFFF" /> : null}
        </Pressable>
      ) : (
        <View style={{ height: spacing.sm }} />
      )}
    </HeroSurface>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  lab: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 26, paddingHorizontal: 10, borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  labLate: { backgroundColor: ramp.coral[700] },
  labText: { textTransform: 'uppercase', letterSpacing: 0.6 },
  tile: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  title: { marginTop: spacing.md, marginBottom: spacing.xs, fontSize: 24, lineHeight: 30 },
  acts: { flexDirection: 'row', gap: 10, marginTop: spacing.lg, marginBottom: spacing.md },
  primary: { flex: 1 },
  more: { width: 56, height: 56, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  next: {
    flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48,
    borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.14)', paddingTop: spacing.md, paddingBottom: 6,
  },
  flex: { flex: 1 },
});
