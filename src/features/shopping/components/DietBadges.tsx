import { useT } from '@/core/i18n';
import { Pill, Row } from '@/core/ui';
import { DIET_ICONS, type DietBadge } from '../domain/categories';

export function DietBadges({ diet }: { diet: readonly DietBadge[] }) {
  const { t } = useT('shopping');
  if (diet.length === 0) return null;
  return (
    <Row wrap gap={4}>
      {diet.map((d) => (
        <Pill key={d} tone={d === 'halal' ? 'success' : 'info'} label={`${DIET_ICONS[d]} ${t(`diet.${d}`)}`} />
      ))}
    </Row>
  );
}
