import { router } from 'expo-router';
import { View } from 'react-native';

import { resetAllStores } from '@/core/data/persisted-store';
import { useT } from '@/core/i18n';
import { landingRoute } from '@/core/navigation/role-tabs';
import { useSession } from '@/core/session/session-store';
import { colors, spacing } from '@/core/theme/tokens';
import { AppText } from '@/core/ui/AppText';
import { Avatar, AvatarStack } from '@/core/ui/Avatar';
import { Button } from '@/core/ui/Button';
import { Card } from '@/core/ui/Card';
import { Icon, IconTile } from '@/core/ui/icons';
import { ListGroup, ListRow } from '@/core/ui/ListRow';
import { SectionHeader } from '@/core/ui/misc';
import { Screen } from '@/core/ui/Screen';
import { JOURNEYS } from './journeys';
import { useJourney } from './store';

/** /demo — play a journey from a fresh demo home, or just look around as one person. */
export function JourneyPicker() {
  const { t } = useT();
  const members = useSession((s) => s.members);
  const current = useSession((s) => s.currentMemberId);
  const start = useJourney((s) => s.start);
  const nameOf = (id: string) => members.find((m) => m.id === id);
  return (
    <Screen
      back={t('actions.close')}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      title={t('journey.pickerTitle')}
      subtitle={t('journey.pickerSubtitle')}
      hideHelp
      testID="journey-picker"
    >
      <View style={{ gap: spacing.sm + 2 }}>
        {JOURNEYS.map((j) => (
          <Card key={j.id} onPress={() => start(j.id)} accessibilityLabel={t(j.titleKey)} testID={`journey-${j.id}`} style={styles.card}>
            <AvatarStack
              size={40}
              people={j.personas.flatMap((id) => {
                const m = nameOf(id);
                return m ? [{ name: m.displayName, role: m.role }] : [];
              })}
            />
            <View style={{ flex: 1, minWidth: 0 }}>
              <AppText variant="headline">{t(j.titleKey)}</AppText>
              <View style={styles.meta}>
                <Icon name="clock" size={14} color={colors.textMuted} />
                <AppText variant="caption" muted>{t('journey.minutes', { count: j.minutes })}</AppText>
              </View>
            </View>
            {j.icon ? <IconTile name={j.icon} tone={j.tone} size="sm" /> : null}
            <Icon name="chev-r" size={20} color={colors.textTertiary} />
          </Card>
        ))}
      </View>
      <SectionHeader title={t('journey.lookAround')} icon="users" />
      <ListGroup>
        {members.map((m) => (
          <ListRow
            key={m.id}
            testID={`view-as-${m.id}`}
            leading={<Avatar name={m.displayName} role={m.role} size={40} />}
            title={m.displayName}
            subtitle={t(`roles.${m.role}`)}
            right={m.id === current ? <Icon name="check-circle" size={24} color={colors.success} testID={`current-${m.id}`} /> : undefined}
            chevron={m.id !== current}
            onPress={() => {
              useJourney.getState().exit();
              useSession.getState().switchMember(m.id);
              if (router.canDismiss()) router.dismissAll();
              router.replace(landingRoute(m.role) as never);
            }}
          />
        ))}
      </ListGroup>
      <Button kind="ghost" icon="undo" label={t('demo.reset')} onPress={() => resetAllStores()} testID="demo-reset" />
    </Screen>
  );
}

const styles = {
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md + 2, padding: 14 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
} as const;
