import { Switch } from 'react-native';

import { colors } from '@/core/theme/tokens';
import { ListRow, type IconName, type ListRowProps } from '@/core/ui';

export function ToggleRow({ icon, tone, title, subtitle, value, onChange, testID }: {
  icon?: IconName; tone?: ListRowProps['tone']; title: string; subtitle?: string; value: boolean; onChange: (v: boolean) => void; testID?: string;
}) {
  return (
    <ListRow
      icon={icon}
      tone={tone}
      title={title}
      subtitle={subtitle}
      right={
        <Switch testID={testID} accessibilityLabel={title} value={value} onValueChange={onChange}
          trackColor={{ true: colors.accent, false: colors.border }} />
      }
    />
  );
}
