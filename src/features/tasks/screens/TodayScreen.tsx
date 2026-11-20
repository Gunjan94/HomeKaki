import { router } from 'expo-router';
import type { TFunction } from 'i18next';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AlertsBanner } from '@/core/alerts/AlertsBanner';
import { now } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { JourneyTarget } from '@/core/journey/JourneyTarget';
import { useCurrentMember, useSession } from '@/core/session/session-store';
import { colors, semantic, spacing } from '@/core/theme/tokens';
import { useAllTodayItems } from '@/core/today/registry';
import type { TodayItem } from '@/core/today/types';
import {
  AppText, Avatar, Card, EmptyState, Icon, ListGroup, NowCard, ProgressRing, Screen, SectionHeader, StatusPill, TimelineRow,
  useToast, type IconName,
} from '@/core/ui';
import { DAY_PARTS, dayPartOf, hhmm, longDate, type DayPartKey } from '../components/format';
import { todayLook } from '../components/icons';
import { parseTaskItemId } from '../components/nav';
import { RespondSheet, TaskMoreSheet, type RespondTarget } from '../components/RespondSheets';
import { completionFor, useTasks } from '../store';

const PART_ICON: Readonly<Record<DayPartKey, IconName>> = { morning: 'sun', afternoon: 'sunset', evening: 'moon', anytime: 'clock' };

const isDone = (i: TodayItem) => i.status === 'done' || i.status === 'skipped';
const byTime = (a: TodayItem, b: TodayItem) => (a.time ?? '99:99').localeCompare(b.time ?? '99:99');
const open = (item: TodayItem) => item.href && router.push(item.href as never);

/** B1 — the helper's day: one thing to do now, then the rest by morning / afternoon / evening. */
export function TodayScreen() {
  const { t } = useT('tasks');
  const me = useCurrentMember();
  const household = useSession((s) => s.household?.name);
  const items = useAllTodayItems();
  const toast = useToast();
  const [moreOpen, setMoreOpen] = useState(false);
  const [respond, setRespond] = useState<RespondTarget | null>(null);
  const [expanded, setExpanded] = useState<readonly DayPartKey[]>([]);

  const clock = now();
  const time = hhmm(clock);
  const done = items.filter(isDone).length;
  const todo = items.filter((i) => i.status === 'todo').sort(byTime);
  const nowItem = todo[0];
  const nextItem = todo[1];
  const nowTask = nowItem ? parseTaskItemId(nowItem.id) : null;
  const rest = items.filter((i) => i !== nowItem).sort(byTime);
  const isLate = (i: TodayItem) => i.status === 'todo' && !!i.time && i.time < time;

  const complete = (item: TodayItem) => {
    item.onComplete?.();
    const ref = parseTaskItemId(item.id);
    if (ref && completionFor(useTasks.getState().completions, ref.taskId, ref.dateKey)?.status === 'done') {
      toast.show({
        message: t('today.doneToast'),
        icon: 'check-circle',
        actionLabel: t('common:ui.undo'),
        onAction: () => useTasks.getState().undoResponse(ref.taskId, ref.dateKey),
      });
    }
  };
  const toggle = (p: DayPartKey) => setExpanded(expanded.includes(p) ? expanded.filter((x) => x !== p) : [...expanded, p]);

  const row = (item: TodayItem) => {
    const look = todayLook(item);
    const itemDone = isDone(item);
    return (
      <TimelineRow
        key={item.id}
        title={item.title}
        translated={!!item.titleLang && item.titleLang !== me?.language}
        time={item.time}
        subtitle={item.subtitle}
        icon={look.icon}
        tone={look.tone}
        status={itemDone ? 'done' : isLate(item) ? 'late' : 'todo'}
        meta={rowMeta(item, t)}
        onPress={item.href ? () => open(item) : undefined}
        onComplete={!itemDone && item.status === 'todo' && item.onComplete ? () => complete(item) : undefined}
        testID={`today-${item.id}`}
      />
    );
  };

  return (
    <Screen
      testID="today-screen"
      leading={me ? (
        <View style={styles.who}>
          <Avatar name={me.displayName} role={me.role} size={36} />
          <View>
            <AppText variant="callout" weight="bold">{me.displayName}</AppText>
            {household ? <AppText variant="caption" muted>{household}</AppText> : null}
          </View>
        </View>
      ) : undefined}
      eyebrow={longDate(clock, me?.language ?? 'en')}
      title={t('common:tabs.today')}
      titleRight={items.length ? (
        <ProgressRing value={done} max={items.length} size={58} stroke={6} accessibilityLabel={t('common:ui.progress', { done, total: items.length })}>
          <AppText variant="headline" weight="bold" tabular>{done}</AppText>
          <AppText variant="caption" weight="semibold" muted tabular style={styles.of}>/{items.length}</AppText>
        </ProgressRing>
      ) : undefined}
    >
      <AlertsBanner />

      {nowItem ? (
        <JourneyTarget id="tasks.today.now.done" radius={28}>
          <NowCard
            title={nowItem.title}
            titleLang={nowItem.titleLang}
            subtitle={nowItem.subtitle}
            time={nowItem.time}
            late={isLate(nowItem)}
            icon={todayLook(nowItem).icon}
            actionLabel={nowItem.onComplete ? t('common:actions.done') : t('common:ui.open')}
            actionIcon={nowItem.onComplete ? 'check' : 'arrow-r'}
            onAction={() => (nowItem.onComplete ? complete(nowItem) : open(nowItem))}
            onMore={nowTask && nowItem.onComplete ? () => setMoreOpen(true) : undefined}
            onPress={nowItem.href ? () => open(nowItem) : undefined}
            next={nextItem ? { time: nextItem.time, title: nextItem.title, onPress: nextItem.href ? () => open(nextItem) : undefined } : undefined}
          />
        </JourneyTarget>
      ) : null}

      {items.length === 0 ? (
        <Card padded={false}>
          <EmptyState icon="sun" tone="amber" title={t('today.emptyTitle')} message={t('today.emptyBody')} testID="today-empty" />
        </Card>
      ) : !nowItem && done === items.length ? (
        <Card padded={false}>
          <EmptyState icon="check-circle" title={t('today.allDoneTitle')} message={t('today.allDoneBody')} testID="today-all-done" />
        </Card>
      ) : null}

      {DAY_PARTS.map((p) => {
        const inPart = rest.filter((i) => dayPartOf(i.time) === p);
        if (inPart.length === 0) return null;
        const openRows = inPart.filter((i) => !isDone(i));
        const doneRows = inPart.filter(isDone);
        const show = expanded.includes(p);
        return (
          <View key={p} style={styles.section} testID={`today-part-${p}`}>
            <SectionHeader
              title={t(`today.parts.${p}`)}
              icon={PART_ICON[p]}
              count={openRows.length ? t('today.left', { count: openRows.length }) : t('today.doneCount', { count: doneRows.length })}
            />
            <ListGroup>
              {openRows.map(row)}
              {show ? doneRows.map(row) : null}
              {doneRows.length ? (
                <Pressable
                  key="fold"
                  onPress={() => toggle(p)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: show }}
                  style={({ pressed }) => [styles.fold, pressed && styles.pressed]}
                  testID={`today-done-${p}`}
                >
                  <Icon name={show ? 'chev-d' : 'check-circle'} size={20} color={semantic.success.text} />
                  <AppText variant="callout" weight="semibold" color={semantic.success.text} style={styles.flex}>
                    {show ? t('today.hideDone') : t('today.doneCount', { count: doneRows.length })}
                  </AppText>
                  {show ? null : <Icon name="chev-d" size={20} color={colors.textTertiary} />}
                </Pressable>
              ) : null}
            </ListGroup>
          </View>
        );
      })}

      <TaskMoreSheet
        visible={moreOpen && !!nowTask}
        title={nowItem?.title ?? ''}
        subtitle={nowItem?.time}
        onClose={() => setMoreOpen(false)}
        onOpen={() => {
          setMoreOpen(false);
          if (nowItem) open(nowItem);
        }}
        onPick={(kind) => {
          setMoreOpen(false);
          if (nowTask) setRespond({ ...nowTask, kind });
        }}
      />
      <RespondSheet target={respond} onClose={() => setRespond(null)} />
    </Screen>
  );
}

function rowMeta(item: TodayItem, t: TFunction): ReactNode {
  const chips = [
    item.urgent && !isDone(item) ? <StatusPill key="u" label={t('urgent')} tone="danger" icon="alert" /> : null,
    item.status === 'cantDo' ? <StatusPill key="c" label={t('status.cantDo')} tone="warning" icon="x-circle" /> : null,
    item.status === 'needHelp' ? <StatusPill key="h" label={t('status.needHelp')} tone="info" icon="help" /> : null,
  ].filter(Boolean);
  return chips.length ? chips : undefined;
}

const styles = StyleSheet.create({
  who: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  of: { marginTop: -2 },
  section: { gap: spacing.sm },
  fold: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 56, paddingHorizontal: 14 },
  pressed: { backgroundColor: colors.surfaceMuted },
  flex: { flex: 1 },
});
