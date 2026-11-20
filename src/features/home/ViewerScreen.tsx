import { router } from 'expo-router';
import { useMemo } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { now } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { JourneyTarget } from '@/core/journey/JourneyTarget';
import { useCurrentMember, useSession } from '@/core/session/session-store';
import { colors, ramp, semantic, spacing } from '@/core/theme/tokens';
import { useAllTodayItems } from '@/core/today/registry';
import { AppText, AvatarStack, Card, Icon, IconTile, Screen, SpeakButton } from '@/core/ui';
import { dayPart, longDate, shortName } from './greeting';

/** Ah Ma's simple mode: today's medicine, and two huge buttons — call family, or get help now. */
export function ViewerScreen() {
  const { t } = useT();
  const me = useCurrentMember();
  const members = useSession((s) => s.members);
  const family = useMemo(() => members.filter((m) => m.role === 'owner' || m.role === 'coEmployer'), [members]);
  const meds = useAllTodayItems().filter((i) => i.source === 'careElderly');
  const today = now();
  const language = me?.language ?? 'en';
  const greeting = t(`ui.${dayPart(today)}`, { name: shortName(me?.displayName) });
  const callee = family.find((m) => m.phone);

  return (
    <Screen hideHelp headerRight={<SpeakButton text={greeting} language={language} />} leading={<AppText variant="headline" weight="regular" color={ramp.sand[700]}>{longDate(today, language)}</AppText>} testID="viewer-screen">
      <AppText weight="bold" accessibilityRole="header" style={styles.greeting}>{greeting}</AppText>

      <Card style={styles.meds}>
        <View style={styles.medsHead}>
          <IconTile name="pill" tone="plum" />
          <AppText weight="bold" style={styles.big}>{t('ui.myMedicine')}</AppText>
        </View>
        {meds.length === 0 ? (
          <AppText variant="bodyLarge" muted style={styles.row}>{t('ui.nothingNow')}</AppText>
        ) : (
          meds.map((m, i) => {
            const given = m.status === 'done';
            return (
              <View key={m.id} style={[styles.row, i > 0 && styles.sep]} testID={`viewer-med-${m.id}`}>
                <View style={{ flex: 1 }}>
                  <AppText weight="bold" style={styles.big}>{m.title}</AppText>
                  {m.time ? <AppText variant="bodyLarge" muted tabular>{m.time}</AppText> : null}
                </View>
                <View style={[styles.state, { backgroundColor: given ? colors.success : ramp.sand[200] }]}>
                  <Icon name={given ? 'check' : 'clock'} size={28} color={given ? '#FFFFFF' : ramp.sand[700]} strokeWidth={2.4} />
                </View>
              </View>
            );
          })
        )}
      </Card>

      <JourneyTarget id="viewer-call" radius={26}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('ui.callFamily')}
          disabled={!callee}
          onPress={() => callee?.phone && Linking.openURL(`tel:${callee.phone}`)}
          style={({ pressed }) => [styles.huge, { backgroundColor: colors.primary }, pressed && styles.pressed]}
          testID="viewer-call"
        >
          <View style={styles.hugeLabel}>
            <Icon name="phone" size={32} color="#FFFFFF" strokeWidth={2.2} />
            <AppText weight="bold" color="#FFFFFF" style={styles.hugeText}>{t('ui.callFamily')}</AppText>
          </View>
          <AvatarStack size={44} people={family.map((m) => ({ name: m.displayName, role: m.role }))} />
        </Pressable>
      </JourneyTarget>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('ui.needHelpNow')}. ${t('ui.alertEveryone')}`}
        onPress={() => router.push('/help' as never)}
        style={({ pressed }) => [styles.huge, styles.help, pressed && styles.pressed]}
        testID="viewer-help"
      >
        <View style={styles.hugeLabel}>
          <Icon name="sos" size={32} color="#FFFFFF" strokeWidth={2.2} />
          <AppText weight="bold" color="#FFFFFF" style={styles.hugeText}>{t('ui.needHelpNow')}</AppText>
        </View>
        <AppText variant="bodyLarge" weight="medium" color="rgba(255,255,255,0.92)">{t('ui.alertEveryone')}</AppText>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  greeting: { fontSize: 42, lineHeight: 50, letterSpacing: -0.4, marginTop: -spacing.sm },
  meds: { paddingBottom: spacing.sm },
  medsHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  big: { fontSize: 24, lineHeight: 32 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  sep: { borderTopWidth: 1, borderTopColor: ramp.sand[200] },
  state: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  huge: {
    minHeight: 96, borderRadius: 26, paddingHorizontal: 22, paddingVertical: spacing.md, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'space-between',
  },
  help: { backgroundColor: semantic.danger.fill, flexDirection: 'column', justifyContent: 'center', gap: 2 },
  hugeLabel: { flexDirection: 'row', alignItems: 'center', gap: 14, flexShrink: 1 },
  hugeText: { fontSize: 26, lineHeight: 32, flexShrink: 1 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
});
