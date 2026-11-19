import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { todayKey } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { can } from '@/core/session/permissions';
import { AppText, Button, Card, ListRow, Pill, Row, SectionHeader, TextField } from '@/core/ui';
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
  const [kind, setKind] = useState<SchoolItemKind>('item');
  const [text, setText] = useState('');
  const [due, setDue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const list = checklistFor(child.id, todayKey(), s.timetable, s.items);
  const canLog = can(actor.role, 'care.log');

  const add = () => {
    const r = s.add({ childId: child.id, kind, text, lang, ...(due.trim() ? { dueDateKey: due.trim() } : {}) }, actor);
    setError(resultMessage(t, r));
    if (r.ok) { setText(''); setDue(''); }
  };

  return (
    <Card testID="cc-school">
      <SectionHeader title={t('schoolItems.title')} />
      <Pill tone={list.uniform === 'pe' ? 'info' : 'neutral'} label={t(`schoolItems.uniform.${list.uniform ?? 'none'}`)} />
      {list.items.length === 0 ? <AppText muted>{t('schoolItems.empty')}</AppText> : null}
      {list.items.map((i) => (
        <ListRow key={i.id} icon={SCHOOL_ITEM_ICON[i.kind]} title={i.text}
          subtitle={[i.dueDateKey ? t('schoolItems.due', { date: i.dueDateKey }) : '', i.status === 'requested' ? t('schoolItems.requested') : i.needsParent ? t('schoolItems.needsParent') : ''].filter(Boolean).join(' · ')}
          right={canLog ? (
            <Row>
              {i.needsParent && i.status === 'open' && can(actor.role, REPORT_TO_PARENTS)
                ? <Button compact kind="secondary" label={t('schoolItems.askParent')} onPress={() => s.ask(i.id, actor)} testID={`cc-ask-${i.id}`} />
                : null}
              <Button compact kind="ghost" label={t('schoolItems.markDone')} onPress={() => s.done(i.id, actor)} testID={`cc-done-${i.id}`} />
            </Row>
          ) : undefined}
          testID={`cc-item-${i.id}`} />
      ))}
      {canLog ? (
        <>
          <OptionChips options={SCHOOL_ITEM_KINDS} value={kind} onChange={setKind} label={(k) => t(`schoolItems.kinds.${k}`)} testID="cc-item-kind" />
          <TextField label={t('fields.text')} value={text} onChangeText={setText} testID="cc-item-text" />
          <TextField label={t('fields.dueDateKey')} value={due} onChangeText={setDue} />
          <Button kind="secondary" label={t('schoolItems.add')} onPress={add} testID="cc-item-add" />
          <Message text={error} tone="error" />
        </>
      ) : null}
    </Card>
  );
}
