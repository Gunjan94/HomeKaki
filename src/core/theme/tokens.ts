/**
 * Design tokens — Direction A · Warm (design/poc/a-warm/tokens.json).
 * `colors`, `spacing`, `radius`, `fontSize` and `minTouch` keep their original names so every feature compiles.
 */
import type { TextStyle, ViewStyle } from 'react-native';

export const ramp = {
  teal: {
    50: '#EEF7F5', 100: '#D3EBE6', 200: '#A8D6CE', 300: '#74BBB0', 400: '#429D91',
    500: '#1E8075', 600: '#136B62', 700: '#0F5650', 800: '#0D443F', 900: '#0A302D',
  },
  sand: {
    0: '#FFFFFF', 50: '#FBF8F4', 100: '#F7F2EB', 200: '#EDE5DA', 300: '#DFD4C5', 400: '#BCAE9C',
    500: '#9A8B7A', 600: '#6B5E50', 700: '#52473C', 800: '#3A322A', 900: '#241F1A',
  },
  coral: { 50: '#FDF1EC', 100: '#FADCCF', 300: '#F0A88E', 500: '#DC6A47', 700: '#A84A31' },
  plum: { 50: '#F5EEF7', 100: '#E8D9EE', 500: '#8C5A9C', 700: '#6E3F7D' },
  amber: { 50: '#FFF6E3', 100: '#FCE6B8', 500: '#E9A23B', 700: '#8A5300' },
} as const;

/** Soft tint (backgrounds), fill (icons, bars, dots) and text (≥ 4.5:1 on the tint) for each meaning. */
export const semantic = {
  success: { tint: '#E6F4EC', fill: '#3A9B63', text: '#2B6E45' },
  warning: { tint: '#FFF3DC', fill: '#E9A23B', text: '#8A5300' },
  danger: { tint: '#FCE9E5', fill: '#D2513B', text: '#B3392A' },
  info: { tint: '#E7F0FA', fill: '#3D7FC4', text: '#2A609B' },
  care: { tint: ramp.plum[50], fill: ramp.plum[500], text: ramp.plum[700] },
  money: { tint: ramp.amber[50], fill: ramp.amber[500], text: ramp.amber[700] },
} as const;
export type SemanticName = keyof typeof semantic;

export const colors = {
  primary: ramp.teal[600],
  primaryDark: ramp.teal[700],
  onPrimary: '#FFFFFF',
  accent: ramp.coral[500],
  background: ramp.sand[100],
  surface: '#FFFFFF',
  surfaceMuted: ramp.sand[50],
  border: ramp.sand[200],
  borderStrong: ramp.sand[300],
  text: ramp.sand[900],
  textMuted: ramp.sand[600],
  textTertiary: ramp.sand[500],
  success: '#3A9B63',
  warning: '#8A5300',
  danger: '#B3392A',
  dangerFill: semantic.danger.fill,
  dangerSoft: '#FCE9E5',
  info: '#2A609B',
  scrim: 'rgba(36,31,26,0.38)',
  toast: ramp.sand[900],
} as const;
export type ColorName = keyof typeof colors;

/** Member avatar / role colours (background, foreground). */
export const roleColors = {
  owner: { bg: ramp.coral[100], fg: ramp.coral[700] },
  coEmployer: { bg: '#D6E5F5', fg: semantic.info.text },
  family: { bg: ramp.amber[100], fg: ramp.amber[700] },
  viewer: { bg: ramp.plum[100], fg: ramp.plum[700] },
  helper: { bg: ramp.teal[100], fg: ramp.teal[800] },
} as const;

/** Icon tile tones: tinted background + strong foreground, one per domain. */
export const tones = {
  teal: { bg: ramp.teal[50], fg: ramp.teal[700] },
  coral: { bg: ramp.coral[50], fg: ramp.coral[700] },
  plum: { bg: ramp.plum[50], fg: ramp.plum[700] },
  amber: { bg: ramp.amber[50], fg: ramp.amber[700] },
  sky: { bg: semantic.info.tint, fg: semantic.info.text },
  sand: { bg: ramp.sand[100], fg: ramp.sand[700] },
  danger: { bg: semantic.danger.tint, fg: semantic.danger.text },
  success: { bg: semantic.success.tint, fg: semantic.success.text },
  warning: { bg: semantic.warning.tint, fg: semantic.warning.text },
} as const;
export type Tone = keyof typeof tones;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { xs: 8, sm: 12, md: 16, lg: 20, xl: 24, xxl: 28, pill: 999 } as const;

/** Base font sizes; multiplied by the user's text scale (large-text mode = 1.3). `bodyLarge` is kept for older screens. */
export const fontSize = {
  caption: 13, subhead: 14, callout: 15, body: 16, headline: 17, bodyLarge: 18, title: 22, title1: 28, display: 34,
} as const;

export type FontWeightName = 'regular' | 'medium' | 'semibold' | 'bold';
export const fontWeight: Record<FontWeightName, NonNullable<TextStyle['fontWeight']>> = {
  regular: '400', medium: '500', semibold: '600', bold: '700',
};

export type TypeVariant =
  | 'display' | 'title1' | 'title' | 'headline' | 'body' | 'callout' | 'subhead' | 'caption' | 'bodyLarge';
interface TypeStyle {
  readonly size: number;
  readonly line: number;
  readonly weight: FontWeightName;
  readonly tracking?: number;
}
/** Type scale (size / line height / default weight / letter spacing in pt). Display uses 800 on web, 700 when bundled. */
export const typeScale: Readonly<Record<TypeVariant, TypeStyle>> = {
  display: { size: 34, line: 41, weight: 'bold', tracking: -0.85 },
  title1: { size: 28, line: 34, weight: 'bold', tracking: -0.42 },
  title: { size: 22, line: 28, weight: 'bold', tracking: -0.33 },
  headline: { size: 17, line: 23, weight: 'semibold' },
  bodyLarge: { size: 18, line: 24, weight: 'medium' },
  body: { size: 16, line: 24, weight: 'regular' },
  callout: { size: 15, line: 21, weight: 'medium' },
  subhead: { size: 14, line: 20, weight: 'regular' },
  caption: { size: 13, line: 18, weight: 'medium' },
};

/** Minimum touch target (WCAG 2.2 / Apple HIG); helper screens use the larger one. */
export const minTouch = 48;
export const helperMinTouch = 56;

type Elevation = Pick<ViewStyle, 'shadowColor' | 'shadowOpacity' | 'shadowRadius' | 'shadowOffset' | 'elevation'>;
export const elevation: Readonly<Record<0 | 1 | 2 | 3, Elevation>> = {
  0: {},
  1: { shadowColor: ramp.sand[800], shadowOpacity: 0.06, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  2: { shadowColor: ramp.sand[800], shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  3: { shadowColor: ramp.sand[900], shadowOpacity: 0.24, shadowRadius: 24, shadowOffset: { width: 0, height: 16 }, elevation: 12 },
};
export type ElevationLevel = keyof typeof elevation;

/** Motion timings in ms; easing is cubic-bezier(.2,.8,.2,1). Reduce-motion turns all of these into instant changes. */
export const motion = {
  ease: [0.2, 0.8, 0.2, 1] as const,
  checkPop: 500,
  rowCollapseDelay: 500,
  rowCollapse: 550,
  sheet: 380,
  scrimFade: 250,
  toast: 450,
  toastVisible: 4000,
  push: 500,
  tapRingPulse: 1400,
} as const;

export const icon = { stroke: 1.75, duotoneOpacity: 0.16, tile: { sm: 36, md: 44, lg: 56 }, tileRadius: { sm: 11, md: 14, lg: 18 } } as const;
