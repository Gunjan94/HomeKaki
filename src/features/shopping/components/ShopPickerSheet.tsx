import { useT } from '@/core/i18n';
import { JourneyTarget } from '@/core/journey';
import { Icon, IconTile, ListGroup, ListRow, Sheet } from '@/core/ui';
import { colors } from '@/core/theme/tokens';
import { SHOPS, type Shop } from '../domain/categories';
import { availableAt, type ShoppingItem } from '../domain/items';

interface Props {
  visible: boolean;
  title: string;
  items: readonly ShoppingItem[];
  selected?: Shop;
  onPick: (shop: Shop | undefined) => void;
  onClose: () => void;
}

/** One row per shop with how many open items can be bought there; "All shops" first. */
export function ShopPickerSheet({ visible, title, items, selected, onPick, onClose }: Props) {
  const { t } = useT('shopping');
  const open = items.filter((i) => !i.checked);
  const count = (shop: Shop | undefined) => open.filter((i) => availableAt(i, shop)).length;
  const row = (shop: Shop | undefined) => {
    const key = shop ?? 'all';
    const on = selected === shop;
    return (
      <JourneyTarget key={key} id={`shopping.shopPick.${key}`} radius={0}>
        <ListRow
          leading={<IconTile name={shop ? 'store' : 'cart'} tone={on ? 'teal' : 'sand'} />}
          title={shop ? t(`shops.${shop}`) : t('allShops')}
          subtitle={t('itemsCount', { count: count(shop) })}
          right={on ? <Icon name="check" size={20} color={colors.primary} /> : undefined}
          chevron={!on}
          onPress={() => onPick(shop)}
          testID={`shop-pick-${key}`}
        />
      </JourneyTarget>
    );
  };
  return (
    <Sheet visible={visible} onClose={onClose} title={title} icon="store" testID="shop-sheet">
      <ListGroup>
        {row(undefined)}
        {SHOPS.map((s) => row(s))}
      </ListGroup>
    </Sheet>
  );
}
