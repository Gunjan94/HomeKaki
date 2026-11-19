import { Stack } from 'expo-router';

import { useT } from '@/core/i18n';
import { useCurrentMember, useCurrentRole } from '@/core/session/session-store';
import { AppText, Card, ListRow, Row, Screen, SectionHeader, SpeakButton } from '@/core/ui';
import { NEVER_COLLECTED, PRIVACY_TOPICS, topicsVisibleTo } from '../domain/privacy';

/** L3 — plain statement: no location tracking, no hidden monitoring, who sees what. */
export function PrivacyScreen() {
  const { t } = useT('help');
  const member = useCurrentMember();
  const role = useCurrentRole();
  const roleName = t(`common:roles.${role}`);
  const neverText = [t('privacy.neverTitle'), ...NEVER_COLLECTED.map((k) => t(`privacy.never.${k}`))].join(' ');

  return (
    <Screen title={t('privacy.title')} subtitle={t('privacy.intro')} testID="privacy-screen">
      <Stack.Screen options={{ title: t('privacy.title') }} />
      <Card tone="success">
        <Row>
          <AppText variant="title" style={{ flex: 1 }}>{t('privacy.neverTitle')}</AppText>
          {member ? <SpeakButton text={neverText} language={member.language} /> : null}
        </Row>
        {NEVER_COLLECTED.map((k) => (
          <AppText key={k} variant="bodyLarge" testID={`never-${k}`}>🚫 {t(`privacy.never.${k}`)}</AppText>
        ))}
      </Card>

      <SectionHeader title={t('privacy.rightsTitle')} />
      <AppText variant="bodyLarge">{t('privacy.rightsBody')}</AppText>

      <SectionHeader title={t('privacy.shareTitle')} />
      <AppText muted>{t('privacy.shareIntro')}</AppText>
      <Card>
        {PRIVACY_TOPICS.map((p) => (
          <ListRow key={p.id} testID={`topic-${p.id}`} title={t(`privacy.topics.${p.id}`)}
            subtitle={t('privacy.seenBy', {
              roles: p.whoSees.map((r) => t(`common:roles.${r}`)).join(t('privacy.roleSeparator')),
            })} />
        ))}
      </Card>

      <SectionHeader title={t('privacy.yourView', { role: roleName })} />
      <Card tone="muted" testID="your-view">
        {topicsVisibleTo(role).map((id) => (
          <AppText key={id}>✓ {t(`privacy.topics.${id}`)}</AppText>
        ))}
      </Card>
    </Screen>
  );
}
