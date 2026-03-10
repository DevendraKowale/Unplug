/**
 * haptics.ts
 *
 * Thin wrapper around expo-haptics that:
 *  • Silently swallows errors (simulator / old device fallback)
 *  • Provides semantic names so call sites stay readable
 */

import * as Haptics from 'expo-haptics';

/** Light tap — filter pills, toggles, secondary actions */
export function tapLight(): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** Medium impact — primary CTA buttons, confirm actions */
export function tapMedium(): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
}

/** Heavy impact — session start, significant milestones */
export function tapHeavy(): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
}

/** Success notification — streak increment, challenge complete, session end */
export function notifySuccess(): void {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}

/** Warning notification — goal alert, gentle override */
export function notifyWarning(): void {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
}

/** Error notification — action blocked, validation fail */
export function notifyError(): void {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
}

/** Selection feedback — switch between tabs, scroll snap */
export function selectionChanged(): void {
  Haptics.selectionAsync().catch(() => {});
}
