import Svg, { Circle, Polyline } from 'react-native-svg';

const W = 136;
const H = 30;
const PAD = 3;

/** Tiny trend line; the last point is highlighted, in `alertColor` when it is out of range. */
export function Sparkline({ values, color, alertColor, alertLast }: { values: readonly number[]; color: string; alertColor: string; alertLast?: boolean }) {
  if (values.length < 2) return null;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const pts = values.map((v, i) => ({
    x: PAD + (i / (values.length - 1)) * (W - PAD * 2),
    y: PAD + (1 - (v - lo) / span) * (H - PAD * 2),
  }));
  const last = pts[pts.length - 1];
  return (
    <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Polyline points={pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      <Circle cx={last.x} cy={last.y} r={3} fill={alertLast ? alertColor : color} />
    </Svg>
  );
}
