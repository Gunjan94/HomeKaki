import { Text, type TextProps, type TextStyle } from 'react-native';

import { colors, fontSize } from '@/core/theme/tokens';
import { useTextScale } from './use-text-scale';

type Variant = 'display' | 'title' | 'bodyLarge' | 'body' | 'caption';

export interface AppTextProps extends TextProps {
  variant?: Variant;
  muted?: boolean;
  bold?: boolean;
  color?: string;
}

const weights: Record<Variant, TextStyle['fontWeight']> = {
  display: '800', title: '700', bodyLarge: '500', body: '400', caption: '400',
};

export function AppText({ variant = 'body', muted, bold, color, style, ...rest }: AppTextProps) {
  const scale = useTextScale();
  const size = fontSize[variant] * scale;
  return (
    <Text
      maxFontSizeMultiplier={2}
      style={[
        {
          fontSize: size,
          lineHeight: Math.round(size * 1.4),
          fontWeight: bold ? '700' : weights[variant],
          color: color ?? (muted ? colors.textMuted : colors.text),
        },
        style,
      ]}
      {...rest}
    />
  );
}
