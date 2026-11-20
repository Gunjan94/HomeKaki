import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { useCurrentRole, useSession } from '@/core/session/session-store';
import { spacing } from '@/core/theme/tokens';
import { AppText, Button, Chip, EmptyState, IconTile, ListGroup, ListRow, Row, Screen } from '@/core/ui';
import { NavTitle } from '../components/NavTitle';
import { CARE_AREAS, CARE_ICON, careSummary, CULTURE_ICON, HOME_ICON } from '../components/ProfileForm';

/** The home's profile: type, cultures, who is cared for and the helper's rest day. */
export function HomeProfileScreen() {
  const { t } = useT('household');
  const household = useSession((s) => s.household);
  const role = useCurrentRole();

  if (!household) {
    return (
      <Screen back title={t('profile.title')} testID="home-profile-screen">
        <NavTitle title={t('profile.title')} />
        <EmptyState icon="home" tone="coral" title={t('hub.noHousehold')} message={t('hub.noHouseholdBody')}
          actionLabel={t('more.newHousehold')} onAction={() => router.push('/household/onboarding' as never)} testID="household-empty" />
      </Screen>
    );
  }

  const canEdit = can(role, 'household.manage');
  const care = CARE_AREAS.filter((a) => household.care?.[a]);
  return (
    <Screen
      back
      title={household.name}
      subtitle={[household.address, t(`homeType.${household.homeType}`)].filter(Boolean).join(' · ')}
      testID="home-profile-screen"
      footer={canEdit ? (
        <Button testID="household-edit" block size="lg" icon="pencil" label={t('profile.edit')} onPress={() => router.push('/household/edit' as never)} />
      ) : undefined}
    >
      <NavTitle title={household.name} />
      <ListGroup>
        <ListRow icon={HOME_ICON[household.homeType]} tone="coral" title={t('profile.homeType')} value={t(`homeType.${household.homeType}`)} />
        <ListRow icon="rest" tone="sand" title={t('profile.restDay')}
          value={household.restDayOfWeek === undefined ? t('profile.noRestDay') : t(`day.${household.restDayOfWeek}`)} />
      </ListGroup>

      <View style={styles.block}>
        <AppText variant="subhead" weight="semibold" muted>{t('profile.cultures')}</AppText>
        {household.cultures.length ? (
          <Row wrap>
            {household.cultures.map((c) => <Chip key={c} icon={CULTURE_ICON[c]} label={t(`culture.${c}`)} />)}
          </Row>
        ) : <AppText muted>—</AppText>}
      </View>

      <View style={styles.block}>
        <AppText variant="subhead" weight="semibold" muted>{t('profile.care')}</AppText>
        {care.length ? (
          <View testID="household-care" accessibilityLabel={careSummary(household.care, t)} style={styles.careRow}>
            {care.map((a) => (
              <View key={a} style={styles.care}>
                <IconTile name={CARE_ICON[a]} tone={a === 'elderly' ? 'plum' : a === 'children' ? 'amber' : 'teal'} size="sm" />
                <AppText variant="callout" weight="medium">{t(`care.${a}`)}</AppText>
              </View>
            ))}
          </View>
        ) : <AppText muted testID="household-care">{t('care.none')}</AppText>}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.sm },
  care: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginRight: spacing.md },
  careRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
