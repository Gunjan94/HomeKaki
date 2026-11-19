import { AppText, Button, Card, EmptyState, Pill, Screen, SectionHeader } from '@/core/ui';

import { PackItemRow } from '../components/PackItemRow';
import { PACK_ICON, PACK_ITEMS } from '../data/packs';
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
      <Screen>
        <EmptyState icon="🔍" message={t('pack.notFound')} />
      </Screen>
    );
  }

  const on = packs.includes(packId);
  const items = resolveItems(PACK_ITEMS[packId], overrides);
  const groups: { key: string; title: string; items: ResolvedItem[] }[] = [
    { key: 'festival', title: t('pack.festivalItems'), items: items.filter((i) => i.festivals.length > 0) },
    { key: 'standing', title: t('pack.standingItems'), items: items.filter((i) => !!i.repeat) },
    { key: 'rules', title: t('pack.rules'), items: items.filter((i) => i.kind === 'rule') },
  ];

  return (
    <Screen title={`${PACK_ICON[packId]} ${t(`packs.${packId}.name`)}`} subtitle={t(`packs.${packId}.description`)} testID="culture-pack">
      <Card tone={on ? 'success' : 'muted'}>
        <Pill label={on ? t('pack.isOn') : t('pack.isOff')} tone={on ? 'success' : 'neutral'} />
        <AppText variant="caption" muted>{t('intro.body')}</AppText>
        {canConfigure ? (
          <Button kind={on ? 'secondary' : 'primary'} label={on ? t('pack.turnOff') : t('pack.turnOn')}
            onPress={() => setPackEnabled(packId, !on, cultures, actor)} testID="pack-switch" />
        ) : (
          <AppText variant="caption" muted>{t('readOnly')}</AppText>
        )}
      </Card>
      {groups.filter((g) => g.items.length > 0).map((g) => (
        <Card key={g.key}>
          <SectionHeader title={g.title} />
          {g.items.map((item) => <PackItemRow key={item.id} item={item} canConfigure={canConfigure} />)}
        </Card>
      ))}
    </Screen>
  );
}
