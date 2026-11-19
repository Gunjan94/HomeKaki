import { useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

import { encodeQr } from '../domain/qr';
import { qrPath } from '../domain/format';

const MARGIN = 4;

export function QrCodeView({ value, size = 220, label }: { value: string; size?: number; label: string }) {
  const { path, dim } = useMemo(() => {
    const qr = encodeQr(value);
    return { path: qrPath(qr.modules, MARGIN), dim: qr.size + MARGIN * 2 };
  }, [value]);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${dim} ${dim}`} accessibilityLabel={label} accessibilityRole="image" testID="invite-qr">
      <Rect x={0} y={0} width={dim} height={dim} fill="#FFFFFF" />
      <Path d={path} fill="#000000" />
    </Svg>
  );
}
