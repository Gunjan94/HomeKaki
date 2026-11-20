import { Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { useCurrentMember, useCurrentRole } from '@/core/session/session-store';
import { colors, semantic, spacing } from '@/core/theme/tokens';
import { AppText, Card, Icon, ListGroup, ListRow, Screen, SectionHeader, SpeakButton } from '@/core/ui';
import { NEVER_COLLECTED, PRIVACY_TOPICS, topicsVisibleTo } from '../domain/privacy';

/** L3 — plain statement: no location tracking, no hidden monitoring, who sees what. */
export function PrivacyScreen() {
  const { t } = useT('help');
  const member = useCurrentMember();
  const role = useCurrentRole();
  const roleName = t(`common:roles.${role}`);
  const neverText = [t('privacy.neverTitle'), ...NEVER_COLLECTED.map((k) => t(`privacy.never.${k}`))].join(' ');

  return (
    <Screen back title={t('privacy.title')} subtitle={t('privacy.intro')} testID="privacy-screen">
      <Stack.Screen options={{ title: t('privacy.title'), headerShown: false }} />
      <Card tone="success" style={styles.card}>
        <View style={styles.head}>
          <Icon name="shield" size={24} color={semantic.success.text} />
          <AppText variant="title" color={semantic.success.text} style={styles.flex}>{t('privacy.neverTitle')}</AppText>
          {member ? <SpeakButton text={neverText} language={member.language} /> : null}
        </View>
        {NEVER_COLLECTED.map((k) => (
          <View key={k} style={styles.line}>
            <Icon name="x-circle" size={22} color={semantic.success.text} />
            <AppText variant="bodyLarge" style={styles.flex} testID={`never-${k}`}>{t(`privacy.never.${k}`)}</AppText>
          </View>
        ))}
      </Card>

      <View style={styles.section}>
        <SectionHeader title={t('privacy.rightsTitle')} />
        <AppText variant="bodyLarge">{t('privacy.rightsBody')}</AppText>
      </View>

      <View style={styles.section}>
        <SectionHeader title={t('privacy.shareTitle')} />
        <AppText variant="subhead" muted>{t('privacy.shareIntro')}</AppText>
        <ListGroup>
          {PRIVACY_TOPICS.map((p) => (
            <ListRow key={p.id} testID={`topic-${p.id}`} title={t(`privacy.topics.${p.id}`)}
              subtitle={t('privacy.seenBy', {
                roles: p.whoSees.map((r) => t(`common:roles.${r}`)).join(t('privacy.roleSeparator')),
              })} />
          ))}
        </ListGroup>
      </View>

      <View style={styles.section}>
        <SectionHeader title={t('privacy.yourView', { role: roleName })} />
        <Card tone="muted" testID="your-view" style={styles.card}>
          {topicsVisibleTo(role).map((id) => (
            <View key={id} style={styles.line}>
              <Icon name="check" size={18} color={colors.primary} />
              <AppText style={styles.flex}>{t(`privacy.topics.${id}`)}</AppText>
            </View>
          ))}
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  section: { gap: spacing.sm },
  flex: { flex: 1 },
});
