/**
 * UnPlug Design System
 * A calm, nature-inspired theme built around greens and soft neutrals.
 * Use these tokens everywhere instead of hardcoded values.
 */

// ─── Color Palette ──────────────────────────────────────────────────────────

export const colors = {
  // Primary greens
  primary: {
    50:  '#F0FAF4',
    100: '#D6F0E0',
    200: '#AADEC0',
    300: '#74C69D',
    400: '#52B788',
    500: '#2D6A4F',  // brand green – main CTA color
    600: '#245C43',
    700: '#1B4D37',
    800: '#133D2B',
    900: '#0B2D1F',
  },

  // Accent – warm sage
  accent: {
    50:  '#F4F9F1',
    100: '#E2EDDA',
    200: '#C5DDB6',
    300: '#A8CC93',
    400: '#8BBB70',
    500: '#6EAA4D',
    600: '#578739',
    700: '#40652A',
    800: '#2A441B',
    900: '#14220D',
  },

  // Soft neutrals
  neutral: {
    50:  '#FAFAFA',
    100: '#F5F5F0',
    200: '#E8E8E0',
    300: '#D0D0C8',
    400: '#A8A89E',
    500: '#808078',
    600: '#606058',
    700: '#484840',
    800: '#303028',
    900: '#181810',
  },

  // Semantic
  success:  '#52B788',
  warning:  '#E9C46A',
  error:    '#E76F51',
  info:     '#457B9D',

  // Surface & background
  background:  '#F0FAF4',
  surface:     '#FFFFFF',
  surfaceAlt:  '#F5F5F0',
  border:      '#D0D0C8',
  borderLight: '#E8E8E0',

  // Text
  text: {
    primary:   '#181810',
    secondary:  '#606058',
    tertiary:   '#A8A89E',
    inverse:    '#FFFFFF',
    link:       '#2D6A4F',
  },

  // Always
  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent',
} as const;

// ─── Typography / Font Scale ─────────────────────────────────────────────────

export const fontFamily = {
  sans:       'System',           // replace with custom font name once loaded
  mono:       'SpaceMono',
  sansLight:  'System',
  sansMedium: 'System',
  sansBold:   'System',
} as const;

export const fontSize = {
  xs:   10,
  sm:   12,
  base: 14,
  md:   16,
  lg:   18,
  xl:   20,
  '2xl': 24,
  '3xl': 28,
  '4xl': 32,
  '5xl': 40,
  '6xl': 48,
} as const;

export const fontWeight = {
  light:    '300',
  regular:  '400',
  medium:   '500',
  semibold: '600',
  bold:     '700',
  black:    '900',
} as const;

export const lineHeight = {
  tight:   1.2,
  snug:    1.35,
  normal:  1.5,
  relaxed: 1.65,
  loose:   2.0,
} as const;

export const letterSpacing = {
  tight:  -0.5,
  normal:  0,
  wide:    0.5,
  wider:   1,
  widest:  2,
} as const;

// ─── Spacing Tokens (4-pt grid) ──────────────────────────────────────────────

export const spacing = {
  0:    0,
  px:   1,
  0.5:  2,
  1:    4,
  1.5:  6,
  2:    8,
  2.5:  10,
  3:    12,
  3.5:  14,
  4:    16,
  5:    20,
  6:    24,
  7:    28,
  8:    32,
  9:    36,
  10:   40,
  12:   48,
  14:   56,
  16:   64,
  20:   80,
  24:   96,
  28:   112,
  32:   128,
  36:   144,
  40:   160,
  48:   192,
  56:   224,
  64:   256,
} as const;

// ─── Border Radius ───────────────────────────────────────────────────────────

export const borderRadius = {
  none:  0,
  xs:    2,
  sm:    4,
  md:    8,
  lg:    12,
  xl:    16,
  '2xl': 20,
  '3xl': 24,
  full:  9999,
} as const;

// ─── Shadows ─────────────────────────────────────────────────────────────────

export const shadows = {
  none: {
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  xs: {
    shadowColor: colors.neutral[900],
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  sm: {
    shadowColor: colors.neutral[900],
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  md: {
    shadowColor: colors.neutral[900],
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  lg: {
    shadowColor: colors.neutral[900],
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.10,
    shadowRadius: 16,
    elevation: 8,
  },
  xl: {
    shadowColor: colors.neutral[900],
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 12,
  },
} as const;

// ─── Animation Durations ─────────────────────────────────────────────────────

export const duration = {
  instant: 0,
  fast:    150,
  normal:  250,
  slow:    400,
  slower:  600,
} as const;

// ─── Z-Index ─────────────────────────────────────────────────────────────────

export const zIndex = {
  hide:    -1,
  base:     0,
  raised:   10,
  dropdown: 100,
  sticky:   200,
  overlay:  300,
  modal:    400,
  toast:    500,
} as const;

// ─── Consolidated theme export ────────────────────────────────────────────────

const theme = {
  colors,
  fontFamily,
  fontSize,
  fontWeight,
  lineHeight,
  letterSpacing,
  spacing,
  borderRadius,
  shadows,
  duration,
  zIndex,
} as const;

export type Theme = typeof theme;
export type ColorToken = typeof colors;
export type SpacingToken = typeof spacing;

export default theme;
