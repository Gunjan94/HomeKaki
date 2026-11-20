import { Pressable, StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import type { CareArea, CultureId, HomeType } from '@/core/session/types';
import { colors, radius, ramp, spacing } from '@/core/theme/tokens';
import { AppText, Chip, IconTile, Row, SegmentedControl, TextField, type IconName } from '@/core/ui';
import { CULTURE_IDS, HOME_TYPES, toggleCulture, type HouseholdProfile } from '../domain/profile';

const HOME_ICON: Record<HomeType, IconName> = { hdb: 'building', condo: 'building', landed: 'home' };
const CULTURE_ICON: Record<CultureId, IconName> = { chinese: 'sparkle', malayMuslim: 'moon', indianHindu: 'sun', christian: 'heart' };
const CARE_ICON: Record<CareArea, IconName> = { elderly: 'heart', children: 'school', pets: 'paw' };
const CARE_AREAS: readonly CareArea[] = ['elderly', 'children', 'pets'];

export type ProfileSection = 'basics' | 'care';

export interface ProfileFormProps {
  value: HouseholdProfile;
  onChange: (next: HouseholdProfile) => void;
  errors?: Readonly<Record<string, string>>;
  sections?: readonly ProfileSection[];
}

/** Household profile fields shared by the onboarding wizard and the profile editor. */
export function ProfileForm({ value, onChange, errors = {}, sections = ['basics', 'care'] }: ProfileFormProps) {
  const { t } = useT('household');
  const patch = (p: Partial<HouseholdProfile>) => onChange({ ...value, ...p });
  return (
    <View style={{ gap: spacing.lg }}>
      {sections.includes('basics') ? (
        <>
          <TextField
            testID="profile-name"
            label={t('profile.name')}
            value={value.name}
            onChangeText={(name) => patch({ name })}
            error={errors.name ? t(`errors.${errors.name}`, { defaultValue: t('errors.generic') }) : undefined}
          />
          <View style={styles.field}>
            <Label text={t('profile.homeType')} />
            <SegmentedControl size="lg" accessibilityLabel={t('profile.homeType')} value={value.homeType}
              options={HOME_TYPES.map((h) => ({ value: h, label: t(`homeType.${h}`), testID: `home-${h}` }))}
              onChange={(homeType) => patch({ homeType })} />
          </View>
        </>
      ) : null}
      {sections.includes('care') ? (
        <>
          <View style={styles.field}>
            <Label text={t('profile.care')} />
            <View style={styles.careGrid}>
              {CARE_AREAS.map((a) => {
                const on = value.care[a];
                return (
                  <Pressable key={a} testID={`care-${a}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={t(`care.${a}`)}
                    onPress={() => patch({ care: { ...value.care, [a]: !on } })}
                    style={({ pressed }) => [styles.careTile, on && styles.careOn, pressed && styles.pressed]}>
                    <IconTile name={CARE_ICON[a]} tone={on ? 'teal' : 'sand'} />
                    <AppText variant="subhead" weight="semibold" numberOfLines={1}>{t(`care.${a}`)}</AppText>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <View style={styles.field}>
            <Label text={t('profile.cultures')} hint={t('profile.culturesHint')} />
            <Row wrap>
              {CULTURE_IDS.map((c) => {
                const on = value.cultures.includes(c);
                return (
                  <Chip key={c} testID={`culture-${c}`} icon={on ? 'check' : CULTURE_ICON[c]} label={t(`culture.${c}`)} selected={on}
                    onPress={() => patch({ cultures: toggleCulture(value.cultures, c) })} />
                );
              })}
            </Row>
          </View>
          <View style={styles.field}>
            <Label text={t('profile.restDay')} />
            <Row wrap>
              <Chip label={t('profile.noRestDay')} selected={value.restDayOfWeek === undefined} onPress={() => patch({ restDayOfWeek: undefined })} />
              {[0, 1, 2, 3, 4, 5, 6].map((d) => (
                <Chip key={d} testID={`rest-${d}`} label={t(`dayShort.${d}`)} selected={value.restDayOfWeek === d} onPress={() => patch({ restDayOfWeek: d })} />
              ))}
            </Row>
          </View>
        </>
      ) : null}
      {Object.keys(errors).some((k) => k !== 'name') ? (
        <AppText variant="caption" color={colors.danger}>{t('errors.generic')}</AppText>
      ) : null}
    </View>
  );
}

function Label({ text, hint }: { text: string; hint?: string }) {
  return (
    <AppText variant="subhead" weight="semibold" color={ramp.sand[700]}>
      {text}
      {hint ? <AppText variant="subhead" muted>{` · ${hint}`}</AppText> : null}
    </AppText>
  );
}

export function careSummary(care: HouseholdProfile['care'] | undefined, t: (k: string) => string): string {
  const on = CARE_AREAS.filter((a) => care?.[a]).map((a) => t(`care.${a}`));
  return on.length ? on.join(' · ') : t('care.none');
}

export { CARE_AREAS, CARE_ICON, CULTURE_ICON, HOME_ICON };

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  careGrid: { flexDirection: 'row', gap: spacing.sm },
  careTile: {
    flex: 1, alignItems: 'center', gap: spacing.sm, paddingVertical: 14, paddingHorizontal: spacing.sm,
    borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border,
  },
  careOn: { borderWidth: 2, borderColor: ramp.teal[500], backgroundColor: ramp.teal[50] },
  pressed: { opacity: 0.7 },
});
