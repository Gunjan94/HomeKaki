import { router, Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { useCurrentMember } from '@/core/session/session-store';
import { spacing, type Tone } from '@/core/theme/tokens';
import { AppText, Chip, ListGroup, ListRow, Row, Screen, SectionHeader, type IconName } from '@/core/ui';
import { DialRow, EmergencyButton } from '../components/DialRow';
import {
  EMBASSIES, linesIn, nationalityForLanguage, orderedEmbassies, type HelpLine, type LineCategory,
} from '../domain/directory';
import { useHelpStore } from '../store';

const LINE_ICONS: Readonly<Record<string, [IconName, Tone]>> = {
  momMdw: ['building', 'sky'], momGeneral: ['building', 'sky'], cde: ['heart', 'teal'], fast: ['heart', 'teal'],
  home: ['ask', 'teal'], sos: ['smile', 'plum'],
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
    linesIn(category).map((l) => {
      const [icon, tone] = LINE_ICONS[l.id] ?? ['phone', 'teal'];
      return (
        <DialRow key={l.id} testID={`dial-${l.id}`} icon={icon} tone={tone} name={t(`lines.${l.id}.name`)}
          description={t(`lines.${l.id}.desc`)} phone={l.phone} badge={badge(l)} />
      );
    });

  const section = (title: string, children: React.ReactNode) => (
    <View style={styles.section}>
      <SectionHeader title={title} />
      <ListGroup>{children}</ListGroup>
    </View>
  );

  return (
    <Screen back hideHelp title={t('title')} subtitle={t('intro')} testID="help-screen">
      <Stack.Screen options={{ title: t('title'), headerShown: false }} />
      <View style={styles.sosRow}>
        <EmergencyButton testID="sos-police" icon="shield" label={t('lines.police.name')} description={t('lines.police.desc')} phone="999" />
        <EmergencyButton testID="sos-scdf" icon="siren" label={t('lines.scdf.name')} description={t('lines.scdf.desc')} phone="995" />
      </View>

      {section(t('sections.government'), lines('government'))}

      <View style={styles.section}>
        <SectionHeader title={t('sections.embassy')} />
        <AppText variant="subhead" muted>{t('embassy.pick')}</AppText>
        <Row wrap>
          {EMBASSIES.map((e) => (
            <Chip key={e.nationality} testID={`nat-${e.nationality}`} label={t(`nationality.${e.nationality}`)}
              selected={e.nationality === nationality} onPress={() => member && setNationality(member.id, e.nationality)} />
          ))}
        </Row>
        {nationality ? (
          <ListGroup>
            <DialRow testID={`embassy-${mine.nationality}`} icon="flag" tone="coral" name={t(`embassyName.${mine.nationality}`)} phone={mine.phone} />
          </ListGroup>
        ) : null}
      </View>

      {section(t('sections.ngo'), lines('ngo'))}
      {section(t('sections.wellbeing'), lines('wellbeing'))}

      <ListGroup>
        <ListRow testID="link-card" icon="pin" tone="coral" title={t('links.card')} subtitle={t('links.cardHint')} chevron
          onPress={() => router.push('/help/emergency' as never)} />
        <ListRow testID="link-privacy" icon="shield" tone="sky" title={t('links.privacy')} subtitle={t('links.privacyHint')} chevron
          onPress={() => router.push('/help/privacy' as never)} />
      </ListGroup>

      <View style={styles.section}>
        <SectionHeader title={nationality ? t('embassy.others') : t('sections.embassy')} />
        <ListGroup>
          {(nationality ? others : [mine, ...others]).map((e) => (
            <DialRow key={e.nationality} testID={`embassy-${e.nationality}`} icon="flag" tone="sand"
              name={t(`embassyName.${e.nationality}`)} phone={e.phone} />
          ))}
        </ListGroup>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sosRow: { flexDirection: 'row', gap: spacing.md },
  section: { gap: spacing.sm },
});
