/** Design tokens — warm "home" palette, large touch targets, accessible contrast. */
export const colors = {
  primary: '#C2571A', // terracotta (home, warmth)
  primaryDark: '#9A4212',
  onPrimary: '#FFFFFF',
  accent: '#1F7A6D', // teal
  background: '#FFF8F1',
  surface: '#FFFFFF',
  surfaceMuted: '#F6EDE4',
  border: '#E7D9CB',
  text: '#2B2118',
  textMuted: '#6B5B4D',
  success: '#2E7D32',
  warning: '#B26A00',
  danger: '#C62828',
  dangerSoft: '#FDECEC',
  info: '#1565C0',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 18, pill: 999 } as const;

/** Base font sizes; multiplied by the user's text scale (large-font mode = 1.3). */
export const fontSize = { caption: 13, body: 16, bodyLarge: 18, title: 22, display: 28 } as const;

/** Minimum touch target (WCAG 2.2 / Apple HIG). */
export const minTouch = 48;

export type ColorName = keyof typeof colors;
