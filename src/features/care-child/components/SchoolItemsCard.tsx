import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { spacing } from '@/core/theme/tokens';
import { Button, Card, Chip, EmptyState, ListGroup, ListRow, SectionHeader, Sheet, StatusPill, TextField } from '@/core/ui';
import type { Child } from '../domain/profile';
import { checklistFor, SCHOOL_ITEM_ICON, SCHOOL_ITEM_KINDS, type SchoolItemKind } from '../domain/school-items';
import { REPORT_TO_PARENTS, useCareChild } from '../store';
import { Message, OptionChips, resultMessage } from './form';
import { useActor } from './use-actor';

/** MC7 — uniform vs PE day from the timetable, items to bring, forms that need a parent. */
export function SchoolItemsCard({ child, lang }: { child: Child; lang: string }) {
  const { t } = useT('careChild');
  const actor = useActor();
  const s = useCareChild(useShallow((x) => ({
    timetable: x.timetable, items: x.schoolItems, add: x.addSchoolItem, done: x.setSchoolItemDone, ask: x.askParent,
  })));
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<SchoolItemKind>('item');
  const [text, setText] = useState('');
  const [due, setDue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const list = checklistFor(child.id, todayKey(), s.timetable, s.items);
  const canLog = can(actor.role, 'care.log');
  const reports = can(actor.role, REPORT_TO_PARENTS);

  const close = () => {
    setAdding(false);
    setError(null);
  };
  const add = () => {
    const r = s.add({ childId: child.id, kind, text, lang, ...(due.trim() ? { dueDateKey: due.trim() } : {}) }, actor);
    setError(resultMessage(t, r));
    if (r.ok) {
      setText('');
      setDue('');
      setAdding(false);
    }
  };

  return (
    <View style={styles.section} testID="cc-school">
      <SectionHeader
        title={t('schoolItems.title')}
        count={list.items.length || undefined}
        actionLabel={canLog ? t('common:actions.add') : undefined}
        onAction={canLog ? () => setAdding(true) : undefined}
        testID="cc-school-header"
      />
      <Chip
        icon="shirt"
        tone={list.uniform === 'pe' ? 'sky' : 'sand'}
        label={t(`schoolItems.uniform.${list.uniform ?? 'none'}`)}
        testID="cc-uniform"
      />
      {list.items.length === 0 ? (
        <Card padded={false}><EmptyState icon="package" tone="sand" message={t('schoolItems.empty')} /></Card>
      ) : (
        <ListGroup>
          {list.items.map((i) => {
            const needsParent = i.needsParent && i.status === 'open';
            return (
              <ListRow
                key={i.id}
                icon={SCHOOL_ITEM_ICON[i.kind]}
                tone={i.needsParent ? 'warning' : 'amber'}
                title={i.text}
                subtitle={[
                  i.dueDateKey ? t('schoolItems.due', { date: i.dueDateKey }) : '',
                  i.needsParent && i.status !== 'requested' ? t('schoolItems.needsParent') : '',
                ].filter(Boolean).join(' · ') || undefined}
                right={(
                  <View style={styles.actions}>
                    {i.status === 'requested' ? <StatusPill tone="info" icon="send" label={t('schoolItems.requested')} /> : null}
                    {needsParent && reports ? (
                      <Button size="sm" kind="secondary" label={t('schoolItems.askParent')} onPress={() => s.ask(i.id, actor)} testID={`cc-ask-${i.id}`} />
                    ) : null}
                    {canLog && !(needsParent && reports) ? (
                      <Button
                        size="sm"
                        kind={i.needsParent ? 'primary' : 'ghost'}
                        label={i.needsParent ? t('schoolItems.sign') : t('schoolItems.markDone')}
                        onPress={() => s.done(i.id, actor)}
                        testID={`cc-done-${i.id}`}
                      />
                    ) : null}
                  </View>
                )}
                testID={`cc-item-${i.id}`}
              />
            );
          })}
        </ListGroup>
      )}
      <Sheet
        visible={adding && canLog}
        onClose={close}
        title={t('schoolItems.add')}
        icon="package"
        tone="amber"
        testID="cc-item-sheet"
        footer={<Button size="lg" block icon="plus" label={t('schoolItems.add')} onPress={add} testID="cc-item-add" />}
      >
        <OptionChips options={SCHOOL_ITEM_KINDS} value={kind} onChange={setKind} label={(k) => t(`schoolItems.kinds.${k}`)} testID="cc-item-kind" />
        <TextField label={t('fields.text')} value={text} onChangeText={setText} testID="cc-item-text" />
        <TextField label={t('fields.dueDateKey')} value={due} onChangeText={setDue} />
        <Message text={error} tone="error" />
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  actions: { alignItems: 'flex-end', gap: spacing.xs },
});
