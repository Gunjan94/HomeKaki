import { View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { colors } from '@/core/theme/tokens';
import { scaleSeries, type ChartPoint } from '../domain/readings';
import type { Range } from '../domain/types';

const BOX = { width: 320, height: 160, pad: 24 } as const;

/** ME5 — simple line chart with the family's normal band shaded. */
export function TrendChart({ data, band, label, testID }: { data: readonly ChartPoint[]; band?: Range; label: string; testID?: string }) {
  const s = scaleSeries(data, BOX, band);
  const outside = (v: number) => (band?.max !== undefined && v > band.max) || (band?.min !== undefined && v < band.min);
  return (
    <View accessible accessibilityLabel={label} testID={testID}>
      <Svg width="100%" height={BOX.height} viewBox={`0 0 ${BOX.width} ${BOX.height}`}>
        <Line x1={BOX.pad} y1={BOX.height - BOX.pad} x2={BOX.width - BOX.pad} y2={BOX.height - BOX.pad} stroke={colors.border} />
        {s.band ? (
          <Rect x={BOX.pad} y={s.band.top} width={BOX.width - BOX.pad * 2} height={Math.max(0, s.band.bottom - s.band.top)}
            fill={colors.success} opacity={0.12} />
        ) : null}
        <SvgText x={2} y={BOX.pad} fontSize={10} fill={colors.textMuted}>{Math.round(s.yMax)}</SvgText>
        <SvgText x={2} y={BOX.height - BOX.pad} fontSize={10} fill={colors.textMuted}>{Math.round(s.yMin)}</SvgText>
        {s.path ? <Path d={s.path} stroke={colors.primary} strokeWidth={2.5} fill="none" /> : null}
        {s.path2 ? <Path d={s.path2} stroke={colors.accent} strokeWidth={2} fill="none" strokeDasharray="4 3" /> : null}
        {s.points.map((p, i) => (
          <Circle key={`p${i}`} cx={p.x} cy={p.y} r={4} fill={outside(data[i].v) ? colors.danger : colors.primary} />
        ))}
      </Svg>
    </View>
  );
}
