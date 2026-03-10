/**
 * useAppBlocking.ts
 *
 * Ergonomic React hook that wires together:
 *  • useBlockingStore  – reactive Zustand state
 *  • AppBlockingService – async actions + native bridge
 *
 * Components should use this hook instead of importing the service or store
 * directly, which keeps the import surface small and keeps component code
 * focused on UI concerns.
 *
 * Usage
 * ─────
 *   const {
 *     blockedApps, sessions, overlay, isCountingDown,
 *     addApp, removeApp, startSession, endSession,
 *     grantOverride, dismissOverlay,
 *     addToWhitelist, removeFromWhitelist, whitelist,
 *   } = useAppBlocking();
 */

import { useCallback } from 'react';
import { useBlockingStore, type BlockedApp, type BlockMode, type BlockSchedule } from '../store/blockingStore';
import { AppBlockingService, type OverlayPayload } from '../services/appBlockingService';

// Re-export types so component files only need one import
export type { BlockedApp, BlockMode, BlockSchedule, OverlayPayload };

// ─────────────────────────────────────────────────────────────────────────────

export function useAppBlocking() {
  // ── Reactive state from Zustand ──────────────────────────────────────────
  const blockedApps     = useBlockingStore((s) => s.blockedApps);
  const sessions        = useBlockingStore((s) => s.sessions);
  const whitelist       = useBlockingStore((s) => s.whitelist);
  const overlay         = useBlockingStore((s) => s.overlay);
  const isCountingDown  = useBlockingStore((s) => s.isCountingDown);

  // ── Blocked-app actions ──────────────────────────────────────────────────

  const addApp = useCallback(
    (app: Omit<BlockedApp, 'addedAt'>) => AppBlockingService.addBlockedApp(app),
    [],
  );

  const removeApp = useCallback(
    (packageName: string) => AppBlockingService.removeBlockedApp(packageName),
    [],
  );

  const updateApp = useCallback(
    (packageName: string, patch: Partial<Omit<BlockedApp, 'packageName'>>) =>
      AppBlockingService.updateBlockedApp(packageName, patch),
    [],
  );

  // ── Whitelist actions ────────────────────────────────────────────────────

  const addToWhitelist = useCallback(
    (packageName: string) => AppBlockingService.addToWhitelist(packageName),
    [],
  );

  const removeFromWhitelist = useCallback(
    (packageName: string) => AppBlockingService.removeFromWhitelist(packageName),
    [],
  );

  const isWhitelisted = useCallback(
    (packageName: string) => AppBlockingService.isUserWhitelisted(packageName),
    [],
  );

  const isSystemWhitelisted = useCallback(
    (packageName: string) => AppBlockingService.isSystemWhitelisted(packageName),
    [],
  );

  // ── Session actions ──────────────────────────────────────────────────────

  const startSession = useCallback(
    (packageName: string, appName: string, mode: BlockMode, durationMs = 0) =>
      AppBlockingService.startSession(packageName, appName, mode, durationMs),
    [],
  );

  const endSession = useCallback(
    (sessionId: string) => AppBlockingService.endSession(sessionId),
    [],
  );

  const getSessionFor = useCallback(
    (packageName: string) =>
      useBlockingStore.getState().getActiveSession(packageName),
    [],
  );

  // ── Overlay actions ──────────────────────────────────────────────────────

  /**
   * Grants a gentle-mode pass-through and hides the overlay.
   * Only valid when `overlay.mode === 'gentle'` and `!isCountingDown`.
   */
  const grantOverride = useCallback(
    (sessionId: string, durationMs?: number) =>
      AppBlockingService.grantGentleOverride(sessionId, durationMs),
    [],
  );

  const dismissOverlay = useCallback(() => AppBlockingService.dismissOverlay(), []);

  // ── Permission helpers ───────────────────────────────────────────────────

  const checkAccessibility = useCallback(
    () => AppBlockingService.isAccessibilityEnabled(),
    [],
  );

  const openAccessibilitySettings = useCallback(
    () => AppBlockingService.openAccessibilitySettings(),
    [],
  );

  // ── Utility ──────────────────────────────────────────────────────────────

  const sessionRemainingMs = useCallback(
    (sessionId: string) => {
      const session = sessions.find((s) => s.id === sessionId);
      return session ? AppBlockingService.sessionRemainingMs(session) : 0;
    },
    [sessions],
  );

  const getBlockStats = useCallback(
    (packageName: string) => AppBlockingService.getBlockStats(packageName),
    [],
  );

  // ── Constants ────────────────────────────────────────────────────────────

  const { GENTLE_COUNTDOWN_MS, DEFAULT_OVERRIDE_DURATION_MS, SYSTEM_WHITELIST } =
    AppBlockingService;

  // ─────────────────────────────────────────────────────────────────────────

  return {
    // State
    blockedApps,
    sessions,
    whitelist,
    overlay,
    isCountingDown,

    // Blocked-app actions
    addApp,
    removeApp,
    updateApp,

    // Whitelist actions
    addToWhitelist,
    removeFromWhitelist,
    isWhitelisted,
    isSystemWhitelisted,

    // Session actions
    startSession,
    endSession,
    getSessionFor,
    sessionRemainingMs,

    // Overlay actions
    grantOverride,
    dismissOverlay,

    // Permission
    checkAccessibility,
    openAccessibilitySettings,

    // Utilities
    getBlockStats,

    // Constants
    GENTLE_COUNTDOWN_MS,
    DEFAULT_OVERRIDE_DURATION_MS,
    SYSTEM_WHITELIST,
  } as const;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Specialised hooks for targeted subscriptions
//  (avoids re-rendering unrelated components on every store change)
// ─────────────────────────────────────────────────────────────────────────────

/** Subscribe only to the overlay payload. Ideal for the overlay component. */
export function useBlockingOverlay() {
  const overlay        = useBlockingStore((s) => s.overlay);
  const isCountingDown = useBlockingStore((s) => s.isCountingDown);

  const grantOverride = useCallback(
    (sessionId: string, durationMs?: number) =>
      AppBlockingService.grantGentleOverride(sessionId, durationMs),
    [],
  );

  const dismiss = useCallback(() => AppBlockingService.dismissOverlay(), []);

  return { overlay, isCountingDown, grantOverride, dismiss };
}

/** Subscribe only to the blocked-apps list. Ideal for the settings/manage screen. */
export function useBlockedApps() {
  const blockedApps = useBlockingStore((s) => s.blockedApps);
  const whitelist   = useBlockingStore((s) => s.whitelist);

  const addApp    = useCallback(
    (app: Omit<BlockedApp, 'addedAt'>) => AppBlockingService.addBlockedApp(app), [],
  );
  const removeApp = useCallback(
    (pkg: string) => AppBlockingService.removeBlockedApp(pkg), [],
  );
  const addToWhitelist = useCallback(
    (pkg: string) => AppBlockingService.addToWhitelist(pkg), [],
  );
  const removeFromWhitelist = useCallback(
    (pkg: string) => AppBlockingService.removeFromWhitelist(pkg), [],
  );

  return { blockedApps, whitelist, addApp, removeApp, addToWhitelist, removeFromWhitelist };
}
