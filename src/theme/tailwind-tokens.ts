/**
 * Re-exports theme tokens in Tailwind-compatible format for tailwind.config.js
 * (CommonJS – must use require-compatible syntax at the module boundary)
 */
import { colors, fontFamily, spacing, borderRadius } from './index';

const tailwindSpacing: Record<string, string> = {};
for (const [k, v] of Object.entries(spacing)) {
  tailwindSpacing[String(k)] = `${v}px`;
}

const tailwindRadius: Record<string, string> = {};
for (const [k, v] of Object.entries(borderRadius)) {
  tailwindRadius[String(k)] = `${v}px`;
}

export const theme = {
  colors: {
    primary: colors.primary,
    accent:  colors.accent,
    neutral: colors.neutral,
    success: colors.success,
    warning: colors.warning,
    error:   colors.error,
    info:    colors.info,
    background: colors.background,
    surface:    colors.surface,
    surfaceAlt: colors.surfaceAlt,
    border:     colors.border,
  },
  fontFamily: {
    sans: [fontFamily.sans],
    mono: [fontFamily.mono],
  },
  spacing:      tailwindSpacing,
  borderRadius: tailwindRadius,
};
