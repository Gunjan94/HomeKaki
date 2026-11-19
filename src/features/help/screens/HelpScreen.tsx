import { router, Stack } from 'expo-router';
import { View } from 'react-native';

import { useT } from '@/core/i18n';
import { useCurrentMember } from '@/core/session/session-store';
import { spacing } from '@/core/theme/tokens';
import { AppText, Card, Chip, ListRow, Row, Screen, SectionHeader } from '@/core/ui';
import { DialRow, EmergencyButton } from '../components/DialRow';
import {
  EMBASSIES, linesIn, nationalityForLanguage, orderedEmbassies, type HelpLine, type LineCategory,
} from '../domain/directory';
import { useHelpStore } from '../store';

const LINE_ICONS: Readonly<Record<string, string>> = {
  momMdw: '🏛️', momGeneral: '🏛️', cde: '🤝', fast: '🤝', home: '🏠', sos: '💬',
};

/** L1 — always-reachable emergency and support numbers. */
export function HelpScreen() {
  const { t } = useT('help');
  const member = useCurrentMember();
  const stored = useHelpStore((s) => (member ? s.nationalityByMember[member.id] : undefined));
  const setNationality = useHelpStore((s) => s.setNationality);
  const nationality = stored ?? (member ? nationalityForLanguage(member.language) : undefined);
  const [mine, ...others] = orderedEmbassies(nationality);

  const badge = (l: HelpLine) =>
    [l.hours ? t(`hours.${l.hours}`) : undefined, l.whatsapp ? t('whatsapp') : undefined].filter(Boolean).join(' · ') || undefined;

  const lines = (category: LineCategory) =>
    linesIn(category).map((l) => (
      <DialRow key={l.id} testID={`dial-${l.id}`} icon={LINE_ICONS[l.id]} name={t(`lines.${l.id}.name`)}
        description={t(`lines.${l.id}.desc`)} phone={l.phone} badge={badge(l)} />
    ));

  return (
    <Screen hideHelp title={t('title')} subtitle={t('intro')} testID="help-screen">
      <Stack.Screen options={{ title: t('title') }} />
      <SectionHeader title={t('sections.emergency')} />
      <Row gap={spacing.md}>
        <EmergencyButton testID="sos-police" label={t('lines.police.name')} phone="999" />
        <EmergencyButton testID="sos-scdf" label={t('lines.scdf.name')} phone="995" />
      </Row>
      <View>
        <AppText muted>999 · {t('lines.police.desc')}</AppText>
        <AppText muted>995 · {t('lines.scdf.desc')}</AppText>
      </View>

      <Card>
        <ListRow testID="link-card" icon="📍" title={t('links.card')} subtitle={t('links.cardHint')}
          onPress={() => router.push('/help/emergency' as never)} />
        <ListRow testID="link-privacy" icon="🔒" title={t('links.privacy')} subtitle={t('links.privacyHint')}
          onPress={() => router.push('/help/privacy' as never)} />
      </Card>

      <SectionHeader title={t('sections.government')} />
      <Card>{lines('government')}</Card>
      <SectionHeader title={t('sections.ngo')} />
      <Card>{lines('ngo')}</Card>
      <SectionHeader title={t('sections.wellbeing')} />
      <Card>{lines('wellbeing')}</Card>

      <SectionHeader title={t('sections.embassy')} />
      <AppText muted>{t('embassy.pick')}</AppText>
      <Row wrap>
        {EMBASSIES.map((e) => (
          <Chip key={e.nationality} testID={`nat-${e.nationality}`} icon={e.flag} label={t(`nationality.${e.nationality}`)}
            selected={e.nationality === nationality} onPress={() => member && setNationality(member.id, e.nationality)} />
        ))}
      </Row>
      {nationality ? (
        <Card tone="success">
          <DialRow testID={`embassy-${mine.nationality}`} icon={mine.flag} name={t(`embassyName.${mine.nationality}`)} phone={mine.phone} />
        </Card>
      ) : null}
      <Card>
        {nationality ? <AppText variant="caption" muted>{t('embassy.others')}</AppText> : null}
        {(nationality ? others : [mine, ...others]).map((e) => (
          <DialRow key={e.nationality} testID={`embassy-${e.nationality}`} icon={e.flag}
            name={t(`embassyName.${e.nationality}`)} phone={e.phone} />
        ))}
      </Card>
    </Screen>
  );
}
