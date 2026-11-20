import { View, StyleSheet } from 'react-native';

import { useT } from '@/core/i18n';
import { JourneyTarget } from '@/core/journey';
import { spacing } from '@/core/theme/tokens';
import { Button } from '@/core/ui';
import type { Decision } from '../domain/types';

interface Props {
  testID: string;
  canDecide: boolean;
  canWithdraw: boolean;
  onDecide: (d: Decision) => void;
  onWithdraw: () => void;
  /** JourneyTarget id for the Approve button. */
  approveTarget?: string;
}

export function DecisionButtons({ testID, canDecide, canWithdraw, onDecide, onWithdraw, approveTarget }: Props) {
  const { t } = useT('rest');
  if (!canDecide && !canWithdraw) return null;
  const approve = (
    <Button size="sm" icon="check" label={t('decision.approve')} testID={`${testID}-approve`} onPress={() => onDecide('approved')} />
  );
  return (
    <View style={styles.row}>
      {canDecide ? (
        <>
          <Button size="sm" kind="ghost" label={t('decision.decline')} testID={`${testID}-decline`} onPress={() => onDecide('declined')} />
          {approveTarget ? <JourneyTarget id={approveTarget} radius={12}>{approve}</JourneyTarget> : approve}
        </>
      ) : null}
      {canWithdraw ? <Button size="sm" kind="ghost" label={t('decision.cancel')} testID={`${testID}-withdraw`} onPress={onWithdraw} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginLeft: 56 } });
