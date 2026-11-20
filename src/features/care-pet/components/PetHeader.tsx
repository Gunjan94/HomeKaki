import { StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { spacing } from '@/core/theme/tokens';
import { AppText, Chip, IconTile } from '@/core/ui';
import { PET_ICONS } from '../domain/schemas';
import type { Pet } from '../domain/types';

export function petSubtitle(pet: Pet, t: (k: string) => string): string {
  return [t(`types.${pet.type}`), pet.breed].filter(Boolean).join(' · ');
}

/** Pet tile, name, type · breed, and the diet / allergy chips above the segments. */
export function PetHeader({ pet }: { pet: Pet }) {
  const { t } = useT('carePet');
  return (
    <View style={styles.wrap} testID="pet-header">
      <View style={styles.row}>
        <IconTile name={PET_ICONS[pet.type]} tone={pet.type === 'fish' ? 'sky' : 'coral'} size="lg" />
        <View style={styles.text}>
          <AppText variant="title1" accessibilityRole="header">{pet.name}</AppText>
          <AppText variant="subhead" muted>{petSubtitle(pet, (k) => t(k))}</AppText>
        </View>
      </View>
      {pet.allergies.length || pet.diet ? (
        <View style={styles.chips}>
          {pet.allergies.length ? <Chip icon="alert" tone="danger" label={t('profile.allergyChip', { allergens: pet.allergies.join(', ') })} /> : null}
          {pet.diet ? <Chip icon="utensils" tone="sand" label={pet.diet} /> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  text: { flex: 1, gap: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
