import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, spacing } from '@/core/theme/tokens';
import { AppText, Button, Pill, Row, TextField, TranslatedText } from '@/core/ui';

import { STANDING, acceptKey } from '../domain/accept';
import type { ResolvedItem, Translate } from '../domain/types';
import { useAcceptBy, useActor, useCultureT } from '../hooks';
import { useCultureStore } from '../store';

export interface PackItemRowProps {
  item: ResolvedItem;
  canConfigure: boolean;
  /** Extra line under the title, e.g. the due date on a festival page. */
  detail?: string;
  added?: boolean;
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

export function PackItemRow({ item, canConfigure, detail, added }: PackItemRowProps) {
  const { t } = useCultureT();
  const by = useAcceptBy();
  const actor = useActor();
  const setItemEnabled = useCultureStore((s) => s.setItemEnabled);
  const editItem = useCultureStore((s) => s.editItem);
  const resetItem = useCultureStore((s) => s.resetItem);
  const acceptStanding = useCultureStore((s) => s.acceptStanding);
  const standingAdded = useCultureStore((s) => !!s.accepted[acceptKey(item.id, STANDING)]);

  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState('');
  const [days, setDays] = useState('');
  const [errors, setErrors] = useState<{ title?: string; daysBefore?: string }>({});
  const [standingFailed, setStandingFailed] = useState(false);

  const timing = timingLabel(item, t);
  const subtitle = [t(`kinds.${item.kind}`), timing].filter(Boolean).join(' · ');

  const startEdit = () => {
    setTitle(item.customTitle?.text ?? '');
    setDays(String(item.daysBefore));
    setErrors({});
    setEditing(true);
  };

  const save = () => {
    const result = editItem(item.id, { title, daysBefore: days }, by.lang, actor);
    if (result === 'forbidden' || result.ok) {
      setEditing(false);
      return;
    }
    setErrors({
      ...(result.errors.title ? { title: t(`item.errors.${result.errors.title}`) } : {}),
      ...(result.errors.daysBefore ? { daysBefore: t(`item.errors.${result.errors.daysBefore}`) } : {}),
    });
  };

  return (
    <View style={[styles.row, !item.enabled && styles.off]} testID={`item-${item.id}`}>
      <Row gap={spacing.md}>
        <AppText style={styles.icon}>{item.icon}</AppText>
        <View style={styles.body}>
          {item.customTitle ? (
            <TranslatedText text={item.customTitle.text} lang={item.customTitle.lang} />
          ) : (
            <AppText variant="bodyLarge">{t(item.titleKey)}</AppText>
          )}
          <AppText variant="caption" muted>{subtitle}</AppText>
          {detail ? <AppText variant="caption" muted>{detail}</AppText> : null}
          <Row wrap>
            {!item.enabled ? <Pill label={t('status.off')} /> : null}
            {item.edited ? <Pill label={t('status.edited')} tone="info" /> : null}
            {added || standingAdded ? <Pill label={t('status.added')} tone="success" /> : null}
          </Row>
        </View>
      </Row>

      {item.stepKeys ? (
        <View style={styles.steps}>
          {item.stepKeys.map((k) => (
            <AppText key={k} variant="caption">• {t(k)}</AppText>
          ))}
        </View>
      ) : null}

      {canConfigure && !editing ? (
        <Row wrap>
          {item.kind !== 'rule' ? (
            <Button compact kind="ghost" label={t('item.edit')} onPress={startEdit} testID={`edit-${item.id}`} />
          ) : null}
          <Button compact kind="secondary" label={item.enabled ? t('item.switchOff') : t('item.switchOn')}
            onPress={() => setItemEnabled(item.id, !item.enabled, actor)} testID={`toggle-${item.id}`} />
          {item.repeat && item.enabled && !standingAdded ? (
            <Button compact label={t('item.addTask')} testID={`standing-${item.id}`}
              onPress={() => setStandingFailed(!acceptStanding(item.id, by))} />
          ) : null}
        </Row>
      ) : null}
      {standingFailed ? <AppText variant="caption" color={colors.danger}>{t('item.notAdded')}</AppText> : null}

      {editing ? (
        <View style={styles.form}>
          <TextField label={t('item.titleLabel')} value={title} onChangeText={setTitle} placeholder={t(item.titleKey)}
            error={errors.title} testID={`title-${item.id}`} />
          <AppText variant="caption" muted>{t('item.titleHint')}</AppText>
          {hasLeadTime(item) ? (
            <TextField label={t('item.daysBeforeLabel')} value={days} onChangeText={setDays} keyboardType="number-pad"
              error={errors.daysBefore} testID={`days-${item.id}`} />
          ) : null}
          <Row wrap>
            <Button compact label={t('item.save')} onPress={save} testID={`save-${item.id}`} />
            <Button compact kind="ghost" label={t('item.cancel')} onPress={() => setEditing(false)} />
            {item.edited ? (
              <Button compact kind="ghost" label={t('item.reset')} onPress={() => { resetItem(item.id, actor); setEditing(false); }} />
            ) : null}
          </Row>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.sm, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  off: { opacity: 0.6 },
  icon: { fontSize: 28, width: 40, textAlign: 'center' },
  body: { flex: 1, gap: 2 },
  steps: { paddingLeft: 52, gap: 2 },
  form: { gap: spacing.sm },
});
