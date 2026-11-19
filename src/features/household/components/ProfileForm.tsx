import { View } from 'react-native';

import { useT } from '@/core/i18n';
import type { CareArea, CultureId, HomeType } from '@/core/session/types';
import { colors, spacing } from '@/core/theme/tokens';
import { AppText, Chip, Row, TextField } from '@/core/ui';
import { CULTURE_IDS, HOME_TYPES, toggleCulture, type HouseholdProfile } from '../domain/profile';

const HOME_ICON: Record<HomeType, string> = { hdb: '🏢', condo: '🏙️', landed: '🏡' };
const CULTURE_ICON: Record<CultureId, string> = { chinese: '🏮', malayMuslim: '🌙', indianHindu: '🪔', christian: '✝️' };
const CARE_ICON: Record<CareArea, string> = { elderly: '👵', children: '🧒', pets: '🐶' };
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
          <View style={{ gap: spacing.xs }}>
            <AppText variant="caption" muted>{t('profile.homeType')}</AppText>
            <Row wrap>
              {HOME_TYPES.map((h) => (
                <Chip key={h} testID={`home-${h}`} icon={HOME_ICON[h]} label={t(`homeType.${h}`)} selected={value.homeType === h} onPress={() => patch({ homeType: h })} />
              ))}
            </Row>
          </View>
        </>
      ) : null}
      {sections.includes('care') ? (
        <>
          <View style={{ gap: spacing.xs }}>
            <AppText variant="caption" muted>{t('profile.cultures')} · {t('profile.culturesHint')}</AppText>
            <Row wrap>
              {CULTURE_IDS.map((c) => (
                <Chip key={c} testID={`culture-${c}`} icon={CULTURE_ICON[c]} label={t(`culture.${c}`)} selected={value.cultures.includes(c)}
                  onPress={() => patch({ cultures: toggleCulture(value.cultures, c) })} />
              ))}
            </Row>
          </View>
          <View style={{ gap: spacing.xs }}>
            <AppText variant="caption" muted>{t('profile.care')}</AppText>
            <Row wrap>
              {CARE_AREAS.map((a) => (
                <Chip key={a} testID={`care-${a}`} icon={CARE_ICON[a]} label={t(`care.${a}`)} selected={value.care[a]}
                  onPress={() => patch({ care: { ...value.care, [a]: !value.care[a] } })} />
              ))}
            </Row>
          </View>
          <View style={{ gap: spacing.xs }}>
            <AppText variant="caption" muted>{t('profile.restDay')}</AppText>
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

export function careSummary(care: HouseholdProfile['care'] | undefined, t: (k: string) => string): string {
  const on = CARE_AREAS.filter((a) => care?.[a]).map((a) => `${CARE_ICON[a]} ${t(`care.${a}`)}`);
  return on.length ? on.join(' · ') : t('care.none');
}

export { CULTURE_ICON, HOME_ICON };
