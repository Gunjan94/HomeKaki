import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AlertsBanner } from '@/core/alerts/AlertsBanner';
import { useT } from '@/core/i18n';
import { useCurrentMember } from '@/core/session/session-store';
import { colors, minTouch, radius, spacing } from '@/core/theme/tokens';
import { useAllTodayItems } from '@/core/today/registry';
import type { TodayItem } from '@/core/today/types';
import { AppText, EmptyState, Pill, Screen, TranslatedText } from '@/core/ui';
import { TaskShortcuts } from '../components/TaskShortcuts';

/** B1 — the helper's home: one list for today, big icons, one tap to complete. */
export function TodayScreen() {
  const { t } = useT();
  const me = useCurrentMember();
  const items = useAllTodayItems();
  const done = items.filter((i) => i.status === 'done').length;
  return (
    <Screen title={t('tabs.today')} subtitle={`${me?.avatarEmoji ?? ''} ${me?.displayName ?? ''} · ${done}/${items.length}`} testID="today-screen">
      <AlertsBanner />
      <TaskShortcuts />
      {items.length === 0 ? <EmptyState icon="☀️" message={t('empty')} /> : null}
      {items.map((item) => (
        <TodayRow key={item.id} item={item} />
      ))}
    </Screen>
  );
}

function TodayRow({ item }: { item: TodayItem }) {
  const isDone = item.status === 'done';
  return (
    <View style={[styles.row, isDone && styles.done, item.urgent && styles.urgent]} testID={`today-${item.id}`}>
      <Pressable style={styles.main} accessibilityRole="button" onPress={() => item.href && router.push(item.href as never)}>
        <AppText style={styles.icon}>{item.icon}</AppText>
        <View style={{ flex: 1, gap: 2 }}>
          {item.titleLang ? <TranslatedText text={item.title} lang={item.titleLang} /> : <AppText variant="bodyLarge">{item.title}</AppText>}
          <AppText variant="caption" muted>
            {[item.time, item.subtitle, item.requestedBy].filter(Boolean).join(' · ')}
          </AppText>
          {item.status === 'cantDo' || item.status === 'needHelp' ? <Pill label={item.status === 'cantDo' ? '✋' : '🙋'} tone="warning" /> : null}
        </View>
      </Pressable>
      {item.onComplete && !isDone ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Done" testID={`complete-${item.id}`} onPress={item.onComplete} style={styles.check}>
          <AppText variant="title" color={colors.onPrimary}>✓</AppText>
        </Pressable>
      ) : isDone ? (
        <AppText variant="title" color={colors.success}>✓</AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg,
    backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
  },
  done: { opacity: 0.55 },
  urgent: { borderColor: colors.danger, borderWidth: 2 },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: { fontSize: 34 },
  check: {
    width: minTouch + 8, height: minTouch + 8, borderRadius: radius.pill, backgroundColor: colors.success,
    alignItems: 'center', justifyContent: 'center',
  },
});
