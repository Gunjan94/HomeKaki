import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useT } from '@/core/i18n';
import { JourneyTarget } from '@/core/journey/JourneyTarget';
import { useCurrentMember } from '@/core/session/session-store';
import { colors, spacing, type Tone } from '@/core/theme/tokens';
import { AppText, Button, Chip, ListGroup, ListRow, Sheet, TextField, useToast, type IconName } from '@/core/ui';
import { useTasks } from '../store';
import { Notice } from './Notice';

export type RespondKind = 'cantDo' | 'needHelp' | 'needItem';
export interface RespondTarget {
  readonly taskId: string;
  readonly dateKey: string;
  readonly kind: RespondKind;
}

export const RESPOND_LOOK: Readonly<Record<RespondKind, { icon: IconName; tone: Tone }>> = {
  cantDo: { icon: 'x-circle', tone: 'warning' },
  needHelp: { icon: 'help', tone: 'sky' },
  needItem: { icon: 'package', tone: 'teal' },
};
export const RESPOND_KINDS: readonly RespondKind[] = ['cantDo', 'needHelp', 'needItem'];

type Reason = 'noTime' | 'itemOut' | 'unwell' | 'other';
const REASONS: readonly (readonly [Reason, IconName])[] = [['noTime', 'clock'], ['itemOut', 'package'], ['unwell', 'medical'], ['other', 'more']];

const TITLE_KEY: Readonly<Record<RespondKind, string>> = { cantDo: 'respond.cantDoPrompt', needHelp: 'respond.needHelp', needItem: 'respond.needItem' };
const FIELD_KEY: Readonly<Record<RespondKind, string>> = { cantDo: 'respond.note', needHelp: 'respond.needHelpPrompt', needItem: 'respond.needItemPrompt' };

/** B6/B7 — the helper's other answers, one short sheet each. */
export function RespondSheet({ target, onClose }: { readonly target: RespondTarget | null; readonly onClose: () => void }) {
  const { t } = useT('tasks');
  const title = useTasks((s) => s.tasks.find((x) => x.id === target?.taskId)?.title);
  if (!target || title === undefined) return null;
  const look = RESPOND_LOOK[target.kind];
  return (
    <Sheet visible onClose={onClose} title={t(TITLE_KEY[target.kind])} subtitle={title} icon={look.icon} tone={look.tone} testID="respond-sheet">
      <RespondForm key={`${target.taskId}@${target.dateKey}:${target.kind}`} target={target} onSent={onClose} />
    </Sheet>
  );
}

function RespondForm({ target, onSent }: { readonly target: RespondTarget; readonly onSent: () => void }) {
  const { t } = useT('tasks');
  const me = useCurrentMember();
  const toast = useToast();
  const [reason, setReason] = useState<Reason | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { kind } = target;

  const send = () => {
    if (!me) return;
    const note = text.trim();
    const input =
      kind === 'needItem'
        ? { status: kind, itemName: note || undefined, reasonLang: me.language }
        : {
            status: kind,
            reason: [reason ? t(`respond.reasons.${reason}`) : '', note].filter(Boolean).join(' — ') || undefined,
            reasonLang: me.language,
          };
    const res = useTasks.getState().respond(target.taskId, target.dateKey, me.id, input);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    toast.show({ message: t(kind === 'needItem' ? 'respond.addedToList' : 'respond.sent'), icon: 'check-circle' });
    onSent();
  };

  return (
    <View style={styles.body}>
      {kind === 'cantDo' ? (
        <View style={styles.reasons} accessibilityRole="radiogroup">
          {REASONS.map(([k, icon]) => (
            <View key={k} style={styles.reason}>
              <Chip size="lg" icon={icon} label={t(`respond.reasons.${k}`)} selected={reason === k} onPress={() => setReason(reason === k ? null : k)} testID={`reason-${k}`} />
            </View>
          ))}
        </View>
      ) : null}
      <TextField label={t(FIELD_KEY[kind])} value={text} onChangeText={setText} multiline={kind !== 'needItem'} testID="respond-text" />
      {kind === 'needItem' ? null : <Notice icon="heart" text={t('respond.familyTold')} />}
      {error ? <AppText variant="subhead" color={colors.danger} testID="respond-error">{t(`errors.${error}`)}</AppText> : null}
      <JourneyTarget id="tasks.sheet.send">
        <Button block size="lg" icon="send" label={t('respond.send')} onPress={send} testID="respond-send" />
      </JourneyTarget>
    </View>
  );
}

/** Today's "more" sheet for the Now card: the other answers plus the full task. */
export function TaskMoreSheet({ visible, title, subtitle, onPick, onOpen, onClose }: {
  readonly visible: boolean;
  readonly title: string;
  readonly subtitle?: string;
  readonly onPick: (kind: RespondKind) => void;
  readonly onOpen: () => void;
  readonly onClose: () => void;
}) {
  const { t } = useT('tasks');
  if (!visible) return null;
  return (
    <Sheet visible onClose={onClose} title={title} subtitle={subtitle} testID="more-sheet">
      <ListGroup>
        {RESPOND_KINDS.map((k) => (
          <ListRow key={k} large icon={RESPOND_LOOK[k].icon} tone={RESPOND_LOOK[k].tone} title={t(`respond.${k}`)} onPress={() => onPick(k)} testID={`more-${k}`} />
        ))}
        <ListRow large icon="note" tone="sand" title={t('respond.openDetails')} onPress={onOpen} testID="more-open" />
      </ListGroup>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.lg },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  reason: { flexBasis: '47%', flexGrow: 1 },
});
