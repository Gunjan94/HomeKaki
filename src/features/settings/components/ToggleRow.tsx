import { Switch } from 'react-native';

import { colors } from '@/core/theme/tokens';
import { ListRow } from '@/core/ui';

export function ToggleRow({ icon, title, subtitle, value, onChange, testID }: {
  icon?: string; title: string; subtitle?: string; value: boolean; onChange: (v: boolean) => void; testID?: string;
}) {
  return (
    <ListRow
      icon={icon}
      title={title}
      subtitle={subtitle}
      right={
        <Switch testID={testID} accessibilityLabel={title} value={value} onValueChange={onChange}
          trackColor={{ true: colors.accent, false: colors.border }} />
      }
    />
  );
}
