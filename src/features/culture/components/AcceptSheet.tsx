import { StyleSheet, View } from 'react-native';

import { todayKey } from '@/core/data/clock';
import { JourneyTarget } from '@/core/journey';
import { radius, ramp, spacing } from '@/core/theme/tokens';
import { AppText, Button, IconTile, Sheet, StatusPill, TranslatedText } from '@/core/ui';
import { acceptKey, planFestival } from '../domain/accept';
import { itemsForFestival } from '../domain/packs';
import type { FestivalOccurrence, ResolvedItem } from '../domain/types';
import { formatDay } from '../format';
import { useAcceptBy, useActor, useCultureT } from '../hooks';
import { useCultureStore, type AcceptResult } from '../store';
import { festivalLook, KIND_LOOK } from './look';
import { PackToggle } from './PackToggle';
import { timingLabel } from './PackItemRow';

export interface AcceptSheetProps {
  occurrence: FestivalOccurrence;
  visible: boolean;
  onClose: () => void;
  onDone: (result: AcceptResult) => void;
}

const addable = (i: ResolvedItem) => i.kind === 'task' || i.kind === 'shopping';

/** Pick which prep items of one festival to add to Plan and the shopping list. */
export function AcceptSheet({ occurrence: occ, visible, onClose, onDone }: AcceptSheetProps) {
  const { t } = useCultureT();
  const by = useAcceptBy();
  const actor = useActor();
  const overrides = useCultureStore((s) => s.overrides);
  const accepted = useCultureStore((s) => s.accepted);
  const setItemEnabled = useCultureStore((s) => s.setItemEnabled);
  const acceptFestival = useCultureStore((s) => s.acceptFestival);
  const items = itemsForFestival(occ.festivalId, [occ.pack], overrides).filter(addable);
  const plan = planFestival(occ, items, { ...by, today: todayKey(), accepted });
  const count = plan.tasks.length + plan.shopping.length;
  const look = festivalLook(occ);

  const confirm = () => {
    const r = acceptFestival(occ.id, by);
    if (r !== 'forbidden') onDone(r);
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t(`festivals.${occ.festivalId}.name`)}
      subtitle={`${formatDay(occ.date, t, true)} · ${t('festival.sheetHint')}`}
      icon={look.icon}
      tone={look.tone}
      testID="festival-accept-sheet"
      footer={
        <JourneyTarget id="culture.pack.confirm" radius={radius.md}>
          <Button testID="festival-accept-confirm" size="lg" block icon="plus" disabled={count === 0}
            label={t('festival.addCount', { count })} onPress={confirm} />
        </JourneyTarget>
      }
    >
      <View style={styles.list}>
        {items.map((item, i) => {
          const added = !!accepted[acceptKey(item.id, occ.id)];
          const title = item.customTitle?.text ?? t(item.titleKey);
          return (
            <View key={item.id} style={[styles.row, i > 0 && styles.sep]} testID={`accept-item-${item.id}`}>
              <IconTile name={KIND_LOOK[item.kind].icon} tone={KIND_LOOK[item.kind].tone} size="sm" />
              <View style={styles.text}>
                {item.customTitle ? (
                  <TranslatedText text={item.customTitle.text} lang={item.customTitle.lang} variant="callout" weight="semibold" />
                ) : (
                  <AppText variant="callout" weight="semibold">{title}</AppText>
                )}
                <AppText variant="caption" muted>{[t(`kinds.${item.kind}`), timingLabel(item, t)].join(' · ')}</AppText>
              </View>
              {added ? (
                <StatusPill label={t('status.added')} tone="success" icon="check" />
              ) : (
                <PackToggle on={item.enabled} label={title} testID={`accept-toggle-${item.id}`}
                  onToggle={(on) => setItemEnabled(item.id, on, actor)} />
              )}
            </View>
          );
        })}
        {items.length === 0 ? <AppText variant="subhead" muted style={styles.empty}>{t('festival.noItems')}</AppText> : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  list: { borderRadius: radius.md, borderWidth: 1, borderColor: ramp.sand[200], overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 60, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  sep: { borderTopWidth: 1, borderTopColor: ramp.sand[200] },
  text: { flex: 1, minWidth: 0, gap: 2 },
  empty: { padding: spacing.lg },
});
