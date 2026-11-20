import type { IconName } from '@/core/ui/icons/paths';
import type { HealthReading, Range, ReadingKind, Thresholds } from './types';

/** Starting limits a family can change. Not medical advice — the family should agree them with the doctor. */
export const DEFAULT_THRESHOLDS: Thresholds = {
  bpSys: { min: 90, max: 140 },
  bpDia: { min: 60, max: 90 },
  sugar: { min: 4, max: 10 },
  temperature: { min: 35.5, max: 37.5 },
  weight: {},
};

export const UNITS: Readonly<Record<ReadingKind, string>> = {
  bp: 'mmHg', sugar: 'mmol/L', temperature: '°C', weight: 'kg',
};

export const READING_ICONS: Readonly<Record<ReadingKind, IconName>> = {
  bp: 'pulse', sugar: 'drop', temperature: 'sun', weight: 'scale',
};

export type RangeStatus = 'ok' | 'low' | 'high';

export interface ReadingValue {
  readonly kind: ReadingKind;
  readonly value: number;
  readonly value2?: number;
}

function inRange(v: number, r: Range): RangeStatus {
  if (r.max !== undefined && v > r.max) return 'high';
  if (r.min !== undefined && v < r.min) return 'low';
  return 'ok';
}

export function primaryRange(kind: ReadingKind, th: Thresholds): Range {
  return kind === 'bp' ? th.bpSys : th[kind];
}

export function checkReading(r: ReadingValue, th: Thresholds): RangeStatus {
  if (r.kind !== 'bp') return inRange(r.value, th[r.kind]);
  const results = [inRange(r.value, th.bpSys), r.value2 === undefined ? 'ok' : inRange(r.value2, th.bpDia)];
  if (results.includes('high')) return 'high';
  return results.includes('low') ? 'low' : 'ok';
}

export function formatReading(r: ReadingValue): string {
  const v = r.kind === 'bp' ? `${r.value}/${r.value2 ?? '—'}` : String(r.value);
  return `${v} ${UNITS[r.kind]}`;
}

export function seriesFor(readings: readonly HealthReading[], elderlyId: string, kind: ReadingKind, limit = 14): HealthReading[] {
  return readings
    .filter((r) => r.elderlyId === elderlyId && r.kind === kind)
    .sort((a, b) => a.at.localeCompare(b.at))
    .slice(-limit);
}

export interface ChartPoint {
  readonly t: number;
  readonly v: number;
  readonly v2?: number;
}

export interface ChartBox {
  readonly width: number;
  readonly height: number;
  readonly pad: number;
}

export interface ScaledSeries {
  readonly points: readonly { x: number; y: number; y2?: number }[];
  readonly path: string;
  readonly path2?: string;
  readonly yMin: number;
  readonly yMax: number;
  readonly band?: { top: number; bottom: number };
  readonly toY: (v: number) => number;
}

const round = (n: number) => Math.round(n * 10) / 10;
const toPath = (pts: readonly { x: number; y: number }[]) =>
  pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${round(p.x)},${round(p.y)}`).join(' ');

/** Map readings to SVG coordinates. The y domain covers data and the threshold band, with 10 % headroom. */
export function scaleSeries(data: readonly ChartPoint[], box: ChartBox, band?: Range): ScaledSeries {
  const values = data.flatMap((p) => (p.v2 === undefined ? [p.v] : [p.v, p.v2]));
  const domain = [...values, ...(band?.min !== undefined ? [band.min] : []), ...(band?.max !== undefined ? [band.max] : [])];
  let lo = domain.length ? Math.min(...domain) : 0;
  let hi = domain.length ? Math.max(...domain) : 1;
  const span = hi - lo;
  const headroom = span === 0 ? 1 : span * 0.1;
  lo -= headroom;
  hi += headroom;

  const top = box.pad;
  const bottom = box.height - box.pad;
  const left = box.pad;
  const right = box.width - box.pad;
  const toY = (v: number) => round(bottom - ((v - lo) / (hi - lo)) * (bottom - top));
  const ts = data.map((p) => p.t);
  const tMin = Math.min(...ts);
  const tMax = Math.max(...ts);
  const toX = (t: number) => (tMax === tMin ? round((left + right) / 2) : round(left + ((t - tMin) / (tMax - tMin)) * (right - left)));

  const points = data.map((p) => ({ x: toX(p.t), y: toY(p.v), ...(p.v2 === undefined ? {} : { y2: toY(p.v2) }) }));
  const second = points.filter((p) => p.y2 !== undefined).map((p) => ({ x: p.x, y: p.y2 as number }));
  const hasBand = band && (band.min !== undefined || band.max !== undefined);
  return {
    points,
    path: toPath(points),
    ...(second.length ? { path2: toPath(second) } : {}),
    yMin: lo,
    yMax: hi,
    ...(hasBand ? { band: { top: band.max !== undefined ? toY(band.max) : top, bottom: band.min !== undefined ? toY(band.min) : bottom } } : {}),
    toY,
  };
}
