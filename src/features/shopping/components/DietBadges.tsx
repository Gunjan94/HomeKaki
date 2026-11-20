import { useT } from '@/core/i18n';
import { Chip } from '@/core/ui';
import type { DietBadge } from '../domain/categories';

export function DietBadges({ diet }: { diet: readonly DietBadge[] }) {
  const { t } = useT('shopping');
  return (
    <>
      {diet.map((d) => (
        <Chip key={d} icon={d === 'halal' ? 'check-circle' : 'leaf'} tone={d === 'halal' ? 'success' : 'teal'} label={t(`diet.${d}`)} />
      ))}
    </>
  );
}
