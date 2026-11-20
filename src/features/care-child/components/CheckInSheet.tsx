import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { now } from '@/core/data/clock';
import { useT } from '@/core/i18n';
import { JourneyTarget } from '@/core/journey/JourneyTarget';
import { useCurrentMember } from '@/core/session/session-store';
import { colors, radius, ramp, spacing } from '@/core/theme/tokens';
import { AppText, Avatar, Button, Chip, Icon, Sheet, TextField, useToast } from '@/core/ui';
import type { CheckinKind } from '../domain/checkins';
import type { Child } from '../domain/profile';
import { hhmm } from '../domain/time';
import { useCareChild } from '../store';
import { Message, resultMessage } from './form';
import { useActor } from './use-actor';

export interface CheckInRequest {
  readonly kind: CheckinKind;
  readonly entryId?: string;
  readonly place?: string;
}

/** MC3 — confirm a pick-up or drop-off in one tap; parents are notified with the time and place. */
export function CheckInSheet({ child, request, onClose }: { child: Child; request: CheckInRequest | null; onClose: () => void }) {
  const { t } = useT('careChild');
  const actor = useActor();
  const me = useCurrentMember();
  const checkIn = useCareChild((s) => s.checkIn);
  const toast = useToast();
  const [other, setOther] = useState(false);
  const [collectedBy, setCollectedBy] = useState('');
  const [error, setError] = useState<string | null>(null);
  const kind = request?.kind ?? 'pickedUp';
  const time = hhmm(now());
  const place = request?.place ?? '';

  const close = () => {
    setOther(false);
    setCollectedBy('');
    setError(null);
    onClose();
  };
  const confirm = () => {
    const r = checkIn(child.id, kind, actor, { ...(request?.entryId ? { entryId: request.entryId } : {}), collectedBy });
    if (!r.ok) {
      setError(resultMessage(t, r, { name: collectedBy.trim() }));
      return;
    }
    toast.show({ message: t('checkin.sent'), icon: 'check-circle' });
    close();
  };

  return (
    <Sheet
      visible={!!request}
      onClose={close}
      title={t(`checkin.sheet.${kind}`, { name: child.name })}
      subtitle={[place, time].filter(Boolean).join(' · ')}
      icon={kind === 'pickedUp' ? 'pin' : 'school'}
      tone="amber"
      testID="cc-checkin-sheet"
      footer={(
        <JourneyTarget id="child.pickup.confirm" radius={radius.md}>
          <Button
            size="lg"
            block
            icon="check"
            label={t(`checkin.confirm.${kind}`)}
            onPress={confirm}
            testID="cc-checkin-confirm"
          />
        </JourneyTarget>
      )}
    >
      <View style={styles.who}>
        <Avatar name={child.name} role="family" size={44} />
        <View style={styles.text}>
          <AppText variant="headline">{t(`checkin.with.${kind}`, { name: child.name })}</AppText>
          <AppText variant="subhead" muted>{t('checkin.parentsWillKnow')}</AppText>
        </View>
      </View>
      <View style={styles.chips}>
        {me ? <Chip icon="user" tone="teal" label={me.displayName} /> : null}
        <Chip icon="clock" tone="sand" label={time} />
        {place ? <Chip icon="pin" tone="sand" label={place} /> : null}
      </View>
      {kind === 'pickedUp' ? (
        other ? (
          <TextField label={t('checkin.collectedBy')} value={collectedBy} onChangeText={setCollectedBy} testID="cc-collected-by" />
        ) : (
          <Pressable accessibilityRole="button" onPress={() => setOther(true)} style={styles.link} testID="cc-collected-other">
            <Icon name="users" size={18} color={colors.primary} />
            <AppText variant="callout" weight="semibold" color={colors.primary}>{t('checkin.someoneElse')}</AppText>
          </Pressable>
        )
      ) : null}
      <Message text={error} tone="error" />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  who: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: radius.md, backgroundColor: ramp.sand[50] },
  text: { flex: 1, gap: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  link: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48 },
});
