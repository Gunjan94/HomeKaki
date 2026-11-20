import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, ramp, spacing } from '@/core/theme/tokens';
import { AppText, Button, Icon, IconTile, Sheet, StatusPill, TextField, TranslatedText } from '@/core/ui';

import { STANDING, acceptKey } from '../domain/accept';
import type { ResolvedItem, Translate } from '../domain/types';
import { useAcceptBy, useActor, useCultureT } from '../hooks';
import { useCultureStore } from '../store';
import { KIND_LOOK } from './look';
import { PackToggle } from './PackToggle';

export interface PackItemRowProps {
  item: ResolvedItem;
  canConfigure: boolean;
  /** Extra line under the title, e.g. the due date on a festival page. */
  detail?: string;
  added?: boolean;
  /** Draw a separator above (rows inside a grouped card). */
  separated?: boolean;
}

const hasLeadTime = (item: ResolvedItem) => item.festivals.length > 0 && !item.during && item.kind !== 'rule';

export function timingLabel(item: ResolvedItem, t: Translate): string {
  if (item.kind === 'rule') return '';
  if (item.repeat) return t('timing.weekly');
  const festivals = item.festivals.map((f) => t(`festivals.${f}.name`)).join(', ');
  if (item.during) return `${t('timing.during')} ${festivals}`;
  const lead = item.daysBefore === 0 ? t('timing.onTheDay')
    : item.daysBefore === 1 ? t('timing.dayBefore') : t('timing.daysBefore', { days: item.daysBefore });
  return `${lead} · ${festivals}`;
}

function EditSheet({ item, onClose }: { item: ResolvedItem; onClose: () => void }) {
  const { t } = useCultureT();
  const by = useAcceptBy();
  const actor = useActor();
  const editItem = useCultureStore((s) => s.editItem);
  const resetItem = useCultureStore((s) => s.resetItem);
  const [title, setTitle] = useState(item.customTitle?.text ?? '');
  const [days, setDays] = useState(String(item.daysBefore));
  const [errors, setErrors] = useState<{ title?: string; daysBefore?: string }>({});

  const save = () => {
    const result = editItem(item.id, { title, daysBefore: days }, by.lang, actor);
    if (result === 'forbidden' || result.ok) {
      onClose();
      return;
    }
    setErrors({
      ...(result.errors.title ? { title: t(`item.errors.${result.errors.title}`) } : {}),
      ...(result.errors.daysBefore ? { daysBefore: t(`item.errors.${result.errors.daysBefore}`) } : {}),
    });
  };

  return (
    <Sheet
      visible
      onClose={onClose}
      title={t('item.edit')}
      subtitle={t(item.titleKey)}
      icon={KIND_LOOK[item.kind].icon}
      tone={KIND_LOOK[item.kind].tone}
      testID={`edit-sheet-${item.id}`}
      footer={<Button size="lg" block label={t('item.save')} onPress={save} testID={`save-${item.id}`} />}
    >
      <View style={styles.form}>
        <TextField label={t('item.titleLabel')} value={title} onChangeText={setTitle} placeholder={t(item.titleKey)}
          error={errors.title} testID={`title-${item.id}`} />
        <AppText variant="caption" muted>{t('item.titleHint')}</AppText>
      </View>
      {hasLeadTime(item) ? (
        <TextField label={t('item.daysBeforeLabel')} value={days} onChangeText={setDays} keyboardType="number-pad"
          error={errors.daysBefore} testID={`days-${item.id}`} />
      ) : null}
      {item.edited ? (
        <Button kind="ghost" icon="undo" label={t('item.reset')} testID={`reset-${item.id}`}
          onPress={() => { resetItem(item.id, actor); onClose(); }} />
      ) : null}
    </Sheet>
  );
}

export function PackItemRow({ item, canConfigure, detail, added, separated }: PackItemRowProps) {
  const { t } = useCultureT();
  const by = useAcceptBy();
  const actor = useActor();
  const setItemEnabled = useCultureStore((s) => s.setItemEnabled);
  const acceptStanding = useCultureStore((s) => s.acceptStanding);
  const standingAdded = useCultureStore((s) => !!s.accepted[acceptKey(item.id, STANDING)]);
  const [editing, setEditing] = useState(false);
  const [standingFailed, setStandingFailed] = useState(false);

  const look = KIND_LOOK[item.kind];
  const subtitle = [t(`kinds.${item.kind}`), timingLabel(item, t)].filter(Boolean).join(' · ');
  const title = item.customTitle?.text ?? t(item.titleKey);
  const editable = canConfigure && item.kind !== 'rule';

  const body = (
    <View style={styles.body}>
      {item.customTitle ? (
        <TranslatedText text={item.customTitle.text} lang={item.customTitle.lang} variant="headline" />
      ) : (
        <AppText variant="headline">{title}</AppText>
      )}
      <AppText variant="subhead" muted>{subtitle}</AppText>
      {detail ? <AppText variant="caption" muted>{detail}</AppText> : null}
      {item.stepKeys ? (
        <View style={styles.steps}>
          {item.stepKeys.map((k) => <AppText key={k} variant="caption" color={ramp.sand[700]}>{`•  ${t(k)}`}</AppText>)}
        </View>
      ) : null}
      {!item.enabled || item.edited || added || standingAdded ? (
        <View style={styles.pills}>
          {!item.enabled ? <StatusPill label={t('status.off')} /> : null}
          {item.edited ? <StatusPill label={t('status.edited')} tone="info" icon="pencil" /> : null}
          {added || standingAdded ? <StatusPill label={t('status.added')} tone="success" icon="check" /> : null}
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={[styles.row, separated && styles.sep, !item.enabled && styles.off]} testID={`item-${item.id}`}>
      <View style={styles.top}>
        <IconTile name={look.icon} tone={look.tone} size="sm" />
        {editable ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`${t('item.edit')}: ${title}`} onPress={() => setEditing(true)}
            testID={`edit-${item.id}`} style={({ pressed }) => [styles.flex, pressed && styles.pressed]}>
            {body}
          </Pressable>
        ) : <View style={styles.flex}>{body}</View>}
        {editable ? <Icon name="pencil" size={16} color={ramp.sand[400]} /> : null}
        {canConfigure ? (
          <PackToggle on={item.enabled} label={title} testID={`toggle-${item.id}`}
            stateLabel={item.enabled ? t('status.on') : t('status.off')}
            onToggle={(on) => setItemEnabled(item.id, on, actor)} />
        ) : null}
      </View>
      {canConfigure && item.repeat && item.enabled && !standingAdded ? (
        <View style={styles.indent}>
          <Button size="sm" kind="secondary" icon="plus" label={t('item.addTask')} testID={`standing-${item.id}`}
            onPress={() => setStandingFailed(!acceptStanding(item.id, by))} />
        </View>
      ) : null}
      {standingFailed ? <AppText variant="caption" color={colors.danger} style={styles.indent}>{t('item.notAdded')}</AppText> : null}
      {editing ? <EditSheet item={item} onClose={() => setEditing(false)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.sm, paddingVertical: spacing.md, paddingHorizontal: 14 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: colors.border },
  off: { opacity: 0.6 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  flex: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.7 },
  body: { gap: 2 },
  steps: { gap: 2, marginTop: spacing.xs },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
  indent: { marginLeft: 48 },
  form: { gap: spacing.xs },
});
