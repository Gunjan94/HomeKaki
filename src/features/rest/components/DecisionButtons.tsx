import { useT } from '@/core/i18n';
import { Button, Row } from '@/core/ui';
import type { Decision } from '../domain/types';

interface Props {
  testID: string;
  canDecide: boolean;
  canWithdraw: boolean;
  onDecide: (d: Decision) => void;
  onWithdraw: () => void;
}

export function DecisionButtons({ testID, canDecide, canWithdraw, onDecide, onWithdraw }: Props) {
  const { t } = useT('rest');
  if (!canDecide && !canWithdraw) return null;
  return (
    <Row wrap>
      {canDecide ? (
        <>
          <Button compact kind="success" icon="✓" label={t('decision.approve')} testID={`${testID}-approve`} onPress={() => onDecide('approved')} />
          <Button compact kind="secondary" label={t('decision.decline')} testID={`${testID}-decline`} onPress={() => onDecide('declined')} />
        </>
      ) : null}
      {canWithdraw ? <Button compact kind="ghost" label={t('decision.cancel')} testID={`${testID}-withdraw`} onPress={onWithdraw} /> : null}
    </Row>
  );
}
