import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { now, toDateKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { KIND_STYLE, type InboxItem } from '@/core/inbox/types';
import { colors, semantic, spacing } from '@/core/theme/tokens';
import { AppText } from './AppText';
import { Button } from './Button';
import { IconTile } from './icons';
import { TranslatedText } from './TranslatedText';

/** "09:02" today, otherwise "18/11". */
export function inboxTime(iso: string, today: Date = now()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  if (toDateKey(d) === toDateKey(today)) {
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

export interface NeedsYouCardProps {
  item: InboxItem;
  /** Opens the item; defaults to pushing `item.href`. */
  onOpen?: () => void;
  testID?: string;
}

/** One "Needs you" item: tile, title, translated body, time, and its actions (primary first). */
export function NeedsYouCard({ item, onOpen, testID }: NeedsYouCardProps) {
  const { t } = useT();
  const look = KIND_STYLE[item.kind];
  const open = onOpen ?? (item.href ? () => router.push(item.href as never) : undefined);
  const urgent = item.urgency === 'urgent';
  const id = testID ?? `inbox-${item.id}`;
  return (
    <View style={[styles.wrap, urgent && styles.urgent]} testID={id}>
      <Pressable
        style={styles.top}
        onPress={open}
        disabled={!open}
        accessibilityRole={open ? 'button' : undefined}
        accessibilityLabel={open ? item.title : undefined}
        testID={`${id}-open`}
      >
        <IconTile name={item.icon ?? look.icon} tone={item.tone ?? (urgent ? 'danger' : look.tone)} />
        <View style={styles.text}>
          {item.authorLang ? (
            <TranslatedText text={item.title} lang={item.authorLang} variant="headline" style={styles.title} />
          ) : (
            <AppText variant="headline" style={styles.title}>{item.title}</AppText>
          )}
          {item.body ? (
            item.authorLang ? (
              <TranslatedText text={item.body} lang={item.authorLang} variant="subhead" muted />
            ) : (
              <AppText variant="subhead" muted>{item.body}</AppText>
            )
          ) : null}
          <AppText variant="caption" muted tabular style={styles.time}>{inboxTime(item.createdAt)}</AppText>
        </View>
      </Pressable>
      {item.actions.length ? (
        <View style={styles.acts}>
          {item.actions.map((a, i) => (
            <Button
              key={a.id}
              size="sm"
              kind={a.kind ?? (i === 0 ? 'primary' : 'ghost')}
              icon={a.icon}
              label={t(a.labelKey, { ns: a.ns ?? 'common' })}
              onPress={a.onPress}
              testID={`${id}-${a.id}`}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 14, gap: spacing.md },
  urgent: { backgroundColor: semantic.danger.tint },
  top: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  text: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: 16, lineHeight: 21, color: colors.text },
  time: { marginTop: 2 },
  acts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginLeft: 56 },
});
