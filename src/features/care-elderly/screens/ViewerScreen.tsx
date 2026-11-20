import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { now, todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { JourneyTarget } from '@/core/journey/JourneyTarget';
import { useCurrentMember, useSession } from '@/core/session/session-store';
import { colors, radius, ramp, semantic, spacing } from '@/core/theme/tokens';
import { AppText, AvatarStack, Button, Card, Icon, IconTile, Screen, SpeakButton } from '@/core/ui';
import type { IconName } from '@/core/ui/icons/paths';
import type { DoseStatus } from '../domain/doses';
import { todaysDoses } from '../domain/summary';
import { greetingKey, longDate, shortName } from '../format';
import { useCareElderly } from '../store';

const WHITE = '#FFFFFF';
type Look = { readonly icon: IconName; readonly bg: string; readonly fg: string; readonly label: string };
const LOOK_KEY: Record<DoseStatus, 'given' | 'notYet' | 'later'> = { given: 'given', missed: 'notYet', due: 'notYet', upcoming: 'later' };

/** Ah Ma's simple mode: her medicine today, and two huge buttons — call family, or get help now. */
export function ViewerScreen() {
  const { t } = useT('careElderly');
  const me = useCurrentMember();
  const members = useSession((s) => s.members);
  const profiles = useCareElderly((s) => s.profiles);
  const medications = useCareElderly((s) => s.medications);
  const doseRecords = useCareElderly((s) => s.doses);
  const needsHelpNow = useCareElderly((s) => s.needsHelpNow);
  const [sent, setSent] = useState(false);
  const family = useMemo(() => members.filter((m) => m.role === 'owner' || m.role === 'coEmployer'), [members]);
  const profile = profiles.find((p) => p.memberId === me?.id);
  const at = now();
  const language = me?.language ?? 'en';
  const greeting = t(`common:ui.${greetingKey(at)}`, { name: shortName(me?.displayName) });
  const callee = family.find((m) => m.phone);
  const doses = profile ? todaysDoses(medications, doseRecords, profile.id, todayKey(), at).rows : [];

  const look = (status: DoseStatus): Look => {
    const key = LOOK_KEY[status];
    const label = t(`viewer.${key}`);
    if (key === 'given') return { icon: 'check', bg: semantic.success.fill, fg: WHITE, label };
    if (status === 'missed') return { icon: 'x', bg: semantic.danger.fill, fg: WHITE, label };
    return { icon: 'clock', bg: ramp.sand[200], fg: ramp.sand[700], label };
  };
  const help = () => {
    if (profile && needsHelpNow(profile.id).ok) return setSent(true);
    router.push('/help' as never);
  };

  return (
    <Screen
      hideHelp
      headerRight={<SpeakButton text={greeting} language={language} />}
      leading={<AppText variant="headline" weight="regular" color={ramp.sand[700]}>{longDate(at, language)}</AppText>}
      testID="viewer-screen"
    >
      <AppText weight="bold" accessibilityRole="header" style={styles.greeting}>{greeting}</AppText>

      <Card style={styles.meds}>
        <View style={styles.medsHead}>
          <IconTile name="pill" tone="plum" />
          <AppText weight="bold" style={styles.big}>{t('common:ui.myMedicine')}</AppText>
        </View>
        {doses.length === 0 ? (
          <AppText variant="bodyLarge" muted style={styles.row}>{t('common:ui.nothingNow')}</AppText>
        ) : (
          doses.map(({ dose, med, status }, i) => {
            const l = look(status);
            return (
              <View
                key={dose.key}
                style={[styles.row, i > 0 && styles.sep]}
                accessible
                accessibilityLabel={`${med.name}, ${dose.time}, ${l.label}`}
                testID={`viewer-med-${dose.key}`}
              >
                <View style={[styles.state, { backgroundColor: l.bg }]}>
                  <Icon name={l.icon} size={28} color={l.fg} strokeWidth={2.6} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <AppText weight="bold" style={styles.big}>{med.name}</AppText>
                  <AppText variant="bodyLarge" muted tabular>{dose.time} · {med.dose}</AppText>
                </View>
                <AppText variant="bodyLarge" weight="semibold" color={status === 'missed' ? semantic.danger.text : status === 'given' ? semantic.success.text : ramp.sand[700]}>
                  {l.label}
                </AppText>
              </View>
            );
          })
        )}
      </Card>

      <JourneyTarget id="viewer-call" radius={26}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common:ui.callFamily')}
          disabled={!callee}
          onPress={() => callee?.phone && void Linking.openURL(`tel:${callee.phone}`)}
          style={({ pressed }) => [styles.huge, { backgroundColor: colors.primary }, pressed && styles.pressed]}
          testID="viewer-call"
        >
          <View style={styles.hugeLabel}>
            <Icon name="phone" size={32} color={WHITE} strokeWidth={2.2} />
            <AppText weight="bold" color={WHITE} style={styles.hugeText}>{t('common:ui.callFamily')}</AppText>
          </View>
          <AvatarStack size={44} people={family.map((m) => ({ name: m.displayName, role: m.role }))} />
        </Pressable>
      </JourneyTarget>

      {sent ? (
        <Card tone="danger" testID="viewer-help-sent">
          <View style={styles.medsHead}>
            <IconTile name="check" tone="danger" />
            <AppText weight="bold" style={styles.big}>{t('viewer.helpSent')}</AppText>
          </View>
          <AppText variant="bodyLarge">{t('help.ambulanceHint')}</AppText>
          <Button
            kind="danger"
            size="lg"
            block
            icon="phone"
            label={t('help.call995')}
            onPress={() => void Linking.openURL('tel:995')}
            testID="viewer-call-995"
          />
        </Card>
      ) : (
        <JourneyTarget id="elderly.viewer.helpNow" radius={26}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t('common:ui.needHelpNow')}. ${t('common:ui.alertEveryone')}`}
            onPress={help}
            style={({ pressed }) => [styles.huge, styles.help, pressed && styles.pressed]}
            testID="viewer-help"
          >
            <View style={styles.hugeLabel}>
              <Icon name="sos" size={32} color={WHITE} strokeWidth={2.2} />
              <AppText weight="bold" color={WHITE} style={styles.hugeText}>{t('common:ui.needHelpNow')}</AppText>
            </View>
            <AppText variant="bodyLarge" weight="medium" color="rgba(255,255,255,0.92)">{t('common:ui.alertEveryone')}</AppText>
          </Pressable>
        </JourneyTarget>
      )}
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
  state: { width: 52, height: 52, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  huge: {
    minHeight: 96, borderRadius: 26, paddingHorizontal: 22, paddingVertical: spacing.md, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'space-between',
  },
  help: { backgroundColor: semantic.danger.fill, flexDirection: 'column', justifyContent: 'center', alignItems: 'flex-start', gap: 2 },
  hugeLabel: { flexDirection: 'row', alignItems: 'center', gap: 14, flexShrink: 1 },
  hugeText: { fontSize: 26, lineHeight: 32, flexShrink: 1 },
  pressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
});
