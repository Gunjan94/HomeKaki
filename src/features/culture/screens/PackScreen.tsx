import { StyleSheet, View } from 'react-native';

import { spacing } from '@/core/theme/tokens';
import { AppText, Card, EmptyState, IconTile, Screen, SectionHeader } from '@/core/ui';

import { PACK_LOOK } from '../components/look';
import { PackItemRow } from '../components/PackItemRow';
import { PackToggle } from '../components/PackToggle';
import { PACK_ITEMS } from '../data/packs';
import { resolveItems } from '../domain/packs';
import { PACK_IDS, type PackId, type ResolvedItem } from '../domain/types';
import { useActor, useCanConfigure, useCultureT, useEnabledPacks, useHouseholdCultures } from '../hooks';
import { useCultureStore } from '../store';

const isPack = (id: string): id is PackId => (PACK_IDS as readonly string[]).includes(id);

export function PackScreen({ packId }: { packId: string }) {
  const { t } = useCultureT();
  const packs = useEnabledPacks();
  const cultures = useHouseholdCultures();
  const canConfigure = useCanConfigure();
  const actor = useActor();
  const overrides = useCultureStore((s) => s.overrides);
  const setPackEnabled = useCultureStore((s) => s.setPackEnabled);

  if (!isPack(packId)) {
    return (
      <Screen back>
        <EmptyState icon="search" tone="sand" message={t('pack.notFound')} />
      </Screen>
    );
  }

  const on = packs.includes(packId);
  const name = t(`packs.${packId}.name`);
  const items = resolveItems(PACK_ITEMS[packId], overrides);
  const groups: { key: string; title: string; items: ResolvedItem[] }[] = [
    { key: 'festival', title: t('pack.festivalItems'), items: items.filter((i) => i.festivals.length > 0) },
    { key: 'standing', title: t('pack.standingItems'), items: items.filter((i) => !!i.repeat) },
    { key: 'rules', title: t('pack.rules'), items: items.filter((i) => i.kind === 'rule') },
  ];

  return (
    <Screen title={name} subtitle={t(`packs.${packId}.description`)} back testID="culture-pack">
      <Card style={styles.status}>
        <IconTile name={PACK_LOOK[packId].icon} tone={PACK_LOOK[packId].tone} />
        <View style={styles.flex}>
          <AppText variant="headline">{on ? t('pack.isOn') : t('pack.isOff')}</AppText>
          <AppText variant="caption" muted>{canConfigure ? t('intro.body') : t('readOnly')}</AppText>
        </View>
        {canConfigure ? (
          <PackToggle on={on} label={on ? t('pack.turnOff') : t('pack.turnOn')} stateLabel={on ? t('status.on') : t('status.off')}
            onToggle={(next) => setPackEnabled(packId, next, cultures, actor)} testID="pack-switch" />
        ) : null}
      </Card>
      {groups.filter((g) => g.items.length > 0).map((g) => (
        <View key={g.key} style={styles.group}>
          <SectionHeader title={g.title} count={g.items.length} />
          <Card padded={false}>
            {g.items.map((item, i) => <PackItemRow key={item.id} item={item} canConfigure={canConfigure} separated={i > 0} />)}
          </Card>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  status: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1, minWidth: 0 },
  group: { gap: spacing.sm },
});
