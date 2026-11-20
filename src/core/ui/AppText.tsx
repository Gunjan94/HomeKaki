import { Platform, Text, type TextProps, type TextStyle } from 'react-native';

import { fontFamilyFor } from '@/core/theme/fonts';
import { colors, fontWeight, typeScale, type FontWeightName, type TypeVariant } from '@/core/theme/tokens';
import { useTextScale } from './use-text-scale';

export interface AppTextProps extends TextProps {
  variant?: TypeVariant;
  weight?: FontWeightName;
  muted?: boolean;
  /** Shorthand for weight="bold". */
  bold?: boolean;
  color?: string;
  /** Tabular figures for times and money, so digits line up. */
  tabular?: boolean;
  /** Uppercase overline style (eyebrow above a large title). */
  eyebrow?: boolean;
}

/** fontFamily + fontWeight for a weight; a bundled per-weight family must not also get fontWeight on native. */
export function fontStyle(weight: FontWeightName, heavier = false): TextStyle {
  const family = fontFamilyFor(weight);
  if (family && Platform.OS !== 'web') return { fontFamily: family };
  return { fontFamily: family, fontWeight: heavier && Platform.OS === 'web' ? '800' : fontWeight[weight] };
}

export function textStyleFor(variant: TypeVariant, weight: FontWeightName | undefined, scale: number): TextStyle {
  const spec = typeScale[variant];
  return {
    fontSize: spec.size * scale,
    lineHeight: Math.round(spec.line * scale),
    letterSpacing: spec.tracking,
    ...fontStyle(weight ?? spec.weight, variant === 'display' && !weight),
  };
}

export function AppText({ variant = 'body', weight, muted, bold, color, tabular, eyebrow, style, ...rest }: AppTextProps) {
  const scale = useTextScale();
  return (
    <Text
      maxFontSizeMultiplier={2}
      style={[
        textStyleFor(eyebrow ? 'caption' : variant, bold ? 'bold' : eyebrow ? 'semibold' : weight, scale),
        { color: color ?? (muted || eyebrow ? colors.textMuted : colors.text) },
        tabular && { fontVariant: ['tabular-nums'] },
        eyebrow && { textTransform: 'uppercase', letterSpacing: 0.52 },
        style,
      ]}
      {...rest}
    />
  );
}
