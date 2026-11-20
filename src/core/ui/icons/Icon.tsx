import { Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { colors, icon as iconTokens, tones, type Tone } from '@/core/theme/tokens';
import { ICONS, isIconName, type IconLike, type IconName, type IconShape } from './paths';

export interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  /** Stronger duotone fill, used for selected tab icons. */
  solid?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

function Shape({ s, color, strokeWidth, fillOpacity }: { s: IconShape; color: string; strokeWidth: number; fillOpacity: number }) {
  const paint =
    s.k === 'f'
      ? { fill: color, stroke: 'none' }
      : {
          fill: s.k === 'd' ? color : 'none',
          fillOpacity: s.k === 'd' ? fillOpacity : undefined,
          stroke: color,
          strokeWidth,
          strokeLinecap: 'round' as const,
          strokeLinejoin: 'round' as const,
        };
  if (s.t === 'p') return <Path d={s.d} {...paint} />;
  if (s.t === 'c') return <Circle cx={s.cx} cy={s.cy} r={s.r} {...paint} />;
  return <Rect x={s.x} y={s.y} width={s.width} height={s.height} rx={s.rx} transform={s.transform} {...paint} />;
}

/** A 24-grid stroke icon (Lucide-style, 1.75 stroke with a soft duotone fill). Decorative: label the control, not the icon. */
export function Icon({ name, size = 24, color = colors.text, strokeWidth = iconTokens.stroke, solid, style, testID }: IconProps) {
  const fillOpacity = solid ? 0.32 : iconTokens.duotoneOpacity;
  return (
    <View
      style={[{ width: size, height: size }, style]}
      testID={testID ?? `icon-${name}`}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
    >
      <Svg width={size} height={size} viewBox="0 0 24 24">
        {ICONS[name].map((s, i) => (
          <Shape key={i} s={s} color={color} strokeWidth={strokeWidth} fillOpacity={fillOpacity} />
        ))}
      </Svg>
    </View>
  );
}

export type IconTileSize = 'sm' | 'md' | 'lg';
const TILE: Record<IconTileSize, { box: number; radius: number; glyph: number }> = {
  sm: { box: iconTokens.tile.sm, radius: iconTokens.tileRadius.sm, glyph: 20 },
  md: { box: iconTokens.tile.md, radius: iconTokens.tileRadius.md, glyph: 24 },
  lg: { box: iconTokens.tile.lg, radius: iconTokens.tileRadius.lg, glyph: 28 },
};

export interface IconTileProps {
  name: IconName;
  tone?: Tone;
  size?: IconTileSize;
  muted?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** A tinted rounded square holding an icon in its domain colour (teal home, plum care, coral shopping, amber money…). */
export function IconTile({ name, tone = 'teal', size = 'md', muted, style, testID }: IconTileProps) {
  const t = TILE[size];
  const c = tones[tone];
  return (
    <View
      testID={testID ?? `tile-${name}`}
      style={[
        { width: t.box, height: t.box, borderRadius: t.radius, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' },
        muted && { opacity: 0.6 },
        style,
      ]}
    >
      <Icon name={name} size={t.glyph} color={c.fg} />
    </View>
  );
}

/** Renders an icon name as an Icon; a legacy emoji string as text (older screens, until restyled). */
export function Glyph({ icon, size = 24, color }: { icon: IconLike; size?: number; color?: string }) {
  if (isIconName(icon)) return <Icon name={icon} size={size} color={color} />;
  return (
    <Text style={{ fontSize: size, lineHeight: Math.round(size * 1.2), textAlign: 'center' }} accessible={false}>
      {icon}
    </Text>
  );
}
