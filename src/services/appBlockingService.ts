/**
 * appBlockingService.ts
 *
 * Orchestration layer for UnPlug's app-blocking system.
 *
 * Responsibilities
 * ────────────────
 * • Bridge between Zustand/MMKV state and the native AppBlockingModule.
 * • Subscribe to AccessibilityService events and update the overlay state.
 * • Expose a clean, typed API for all UI interactions.
 * • Manage the 10-second gentle-mode countdown and temp-override windows.
 *
 * Architecture
 * ────────────
 *  ┌─────────────────────────────────────────────────────────────────────┐
 *  │  React Native UI                                                    │
 *  │   └─ appBlockingService  ←────────────────────── event subscription│
 *  │        ├─ useBlockingStore (Zustand + MMKV)                        │
 *  │        └─ AppBlockingNativeModule ──► AppBlockingModule.kt         │
 *  │                                          └─ SharedPreferences      │
 *  │                                               └─ UnPlugA11yService │
 *  └─────────────────────────────────────────────────────────────────────┘
 *
 * On iOS: AccessibilityService is not available.  The service is a no-op
 * (no blocking is enforced at the OS level).  The store and overlay logic
 * still work so you can build and test the UI on iOS simulators.
 */

import { Platform } from 'react-native';
import { EventEmitter, type EventSubscription } from 'expo-modules-core';
import AppBlockingNativeModule, {
  type BlockedAppDetectedEvent,
} from '../../modules/app-blocking';
import {
  useBlockingStore,
  type BlockedApp,
  type BlockMode,
  type BlockSchedule,
  type BlockSession,
  type OverlayPayload,
} from '../store/blockingStore';

// ─────────────────────────────────────────────────────────────────────────────
//  Re-exports (convenience for consumers)
// ─────────────────────────────────────────────────────────────────────────────

export type { BlockedApp, BlockMode, BlockSchedule, BlockSession, OverlayPayload };

// ─────────────────────────────────────────────────────────────────────────────
//  Constants
// ─────────────────────────────────────────────────────────────────────────────

/** Duration (ms) of the gentle-mode countdown before the user may override. */
export const GENTLE_COUNTDOWN_MS = 10_000;

/** Default gentle-mode pass-through window after the user taps "Continue anyway". */
export const DEFAULT_OVERRIDE_DURATION_MS = 5 * 60_000; // 5 minutes

/**
 * System packages that are permanently exempt from blocking.
 * Mirrors the Kotlin PERMANENT_WHITELIST in UnPlugAccessibilityService.
 * Kept here as a JS-side reference for UI validation.
 */
export const SYSTEM_WHITELIST: ReadonlySet<string> = new Set([
  'com.android.phone',
  'com.android.server.telecom',
  'com.android.dialer',
  'com.google.android.dialer',
  'com.samsung.android.dialer',
  'com.android.mms',
  'com.android.messaging',
  'com.google.android.apps.messaging',
  'com.samsung.android.messaging',
  'android',
  'com.android.systemui',
  'com.android.emergency',
]);

// ─────────────────────────────────────────────────────────────────────────────
//  Reflection question pool  (shown in gentle-mode overlay)
// ─────────────────────────────────────────────────────────────────────────────

const REFLECTION_QUESTIONS: readonly string[] = [
  'What were you hoping to find here?',
  'Is this adding to your life right now, or taking something away?',
  'What would you do with 10 extra minutes of focus today?',
  'When did you last feel fully present without your phone?',
  'What important thing have you been putting off?',
  'What does your body need most right now?',
  'Is the habit you\'re building the one you actually want?',
  'Who could you connect with in person instead of scrolling?',
  'What\'s one thing you\'re genuinely grateful for today?',
  'What would your future self thank you for doing right now?',
  'How do you want to feel at the end of today?',
  'What's one tiny step toward something that matters to you?',
  'Are you bored, stressed, or genuinely curious right now?',
  'What would rest look like for you in the next 10 minutes?',
  'What are you avoiding by opening this app?',
  'If you had one hour of deep focus, what would you work on?',
  'What's the most meaningful conversation you could have today?',
  'Name three things within arm's reach you're grateful for.',
  'What would you do if you knew this was your last hour online?',
  'Is opening this app an act of care or avoidance right now?',
] as const;

function pickReflectionQuestion(seed?: string): string {
  // Deterministic pick per package so the same app always shows the same
  // question within a session (avoids jarring changes on repeated intercepts).
  if (seed) {
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
      hash = (hash << 5) - hash + seed.charCodeAt(i);
      hash |= 0;
    }
    return REFLECTION_QUESTIONS[Math.abs(hash) % REFLECTION_QUESTIONS.length];
  }
  return REFLECTION_QUESTIONS[Math.floor(Math.random() * REFLECTION_QUESTIONS.length)];
}

// ─────────────────────────────────────────────────────────────────────────────
//  Native event emitter
// ─────────────────────────────────────────────────────────────────────────────

const emitter = Platform.OS === 'android'
  ? new EventEmitter(AppBlockingNativeModule as any)
  : null;

// ─────────────────────────────────────────────────────────────────────────────
//  Internal state
// ─────────────────────────────────────────────────────────────────────────────

let _detectionSubscription: EventSubscription | null = null;
let _expirySubscription:    EventSubscription | null = null;
let _countdownTimer:        ReturnType<typeof setTimeout> | null = null;
let _isInitialised = false;

// ─────────────────────────────────────────────────────────────────────────────
//  Initialise / teardown
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Must be called once at app startup (e.g. in App.tsx useEffect).
 * Subscribes to native events and restores any sessions that survived a
 * process restart.
 */
async function init(): Promise<void> {
  if (_isInitialised) return;
  _isInitialised = true;

  // Restore store from MMKV (Zustand persist does this automatically, but we
  // still need to prune stale sessions and re-sync to native on startup).
  const store = useBlockingStore.getState();
  store.purgeExpiredSessions();

  if (Platform.OS === 'android') {
    await _syncBlockedAppsToNative();
    _subscribeToNativeEvents();
  }
}

function destroy(): void {
  _detectionSubscription?.remove();
  _expirySubscription?.remove();
  _clearCountdown();
  _isInitialised = false;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Accessibility permission
// ─────────────────────────────────────────────────────────────────────────────

async function isAccessibilityEnabled(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  return AppBlockingNativeModule.isAccessibilityEnabled();
}

async function openAccessibilitySettings(): Promise<void> {
  if (Platform.OS !== 'android') return;
  return AppBlockingNativeModule.openAccessibilitySettings();
}

// ─────────────────────────────────────────────────────────────────────────────
//  Blocked-app management
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Adds or replaces an app in the blocked list, then syncs to native layer.
 *
 * Throws if the package is in:
 * • SYSTEM_WHITELIST  – permanent OS-level exemption (phone, SMS, system UI)
 * • user whitelist    – apps the user has explicitly opted out of blocking
 */
async function addBlockedApp(
  app: Omit<BlockedApp, 'addedAt'>,
): Promise<void> {
  if (SYSTEM_WHITELIST.has(app.packageName)) {
    throw new Error(
      `${app.packageName} is a system package and cannot be blocked.`,
    );
  }
  if (useBlockingStore.getState().isWhitelisted(app.packageName)) {
    throw new Error(
      `${app.appName} is on your whitelist. Remove it from the whitelist first.`,
    );
  }

  useBlockingStore.getState().addBlockedApp(app);
  await _syncBlockedAppsToNative();
}

async function removeBlockedApp(packageName: string): Promise<void> {
  useBlockingStore.getState().removeBlockedApp(packageName);
  await _syncBlockedAppsToNative();
}

async function updateBlockedApp(
  packageName: string,
  patch: Partial<Omit<BlockedApp, 'packageName'>>,
): Promise<void> {
  useBlockingStore.getState().updateBlockedApp(packageName, patch);
  await _syncBlockedAppsToNative();
}

// ─────────────────────────────────────────────────────────────────────────────
//  Session management
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Starts a blocking session for an app.
 *
 * @param packageName  Target package.
 * @param appName      Human-readable app name.
 * @param mode         'gentle' | 'hard'.
 * @param durationMs   0 = indefinite; any positive value = timed session.
 * @returns            Session ID.
 */
async function startSession(
  packageName: string,
  appName: string,
  mode: BlockMode,
  durationMs: number = 0,
): Promise<string> {
  if (!useBlockingStore.getState().isBlocked(packageName)) {
    // Auto-add to blocked list with the requested mode if not already there
    await addBlockedApp({ packageName, appName, mode, schedule: null });
  }

  let sessionId: string;

  if (Platform.OS === 'android') {
    sessionId = await AppBlockingNativeModule.startBlockSession(
      packageName,
      appName,
      mode,
      durationMs,
    );
  } else {
    // iOS: generate a client-side ID (no native enforcement)
    sessionId = `ios-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  const session: BlockSession = {
    id:                sessionId,
    packageName,
    appName,
    mode,
    startedAt:         Date.now(),
    durationMs,
    overrideCount:     0,
    tempOverrideUntil: 0,
  };

  useBlockingStore.getState().upsertSession(session);

  // Schedule JS-side expiry cleanup for timed sessions
  if (durationMs > 0) {
    setTimeout(() => {
      useBlockingStore.getState().removeSession(sessionId);
    }, durationMs);
  }

  return sessionId;
}

async function endSession(sessionId: string): Promise<void> {
  if (Platform.OS === 'android') {
    await AppBlockingNativeModule.endBlockSession(sessionId);
  }
  useBlockingStore.getState().removeSession(sessionId);
  _clearCountdown();
}

// ─────────────────────────────────────────────────────────────────────────────
//  Overlay management
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Called by the native event handler and (on iOS) when the UI wants to
 * simulate a block interception during development.
 */
function triggerOverlay(event: BlockedAppDetectedEvent): void {
  const { packageName, appName, mode, sessionId, sessionEndTime } = event;

  useBlockingStore.getState().showOverlay({
    packageName,
    appName,
    mode,
    sessionId,
    sessionEndTime,
    reflectionQuestion: pickReflectionQuestion(packageName + sessionId),
  });

  if (mode === 'gentle') {
    _startGentleCountdown(sessionId);
  }
}

function dismissOverlay(): void {
  _clearCountdown();
  useBlockingStore.getState().hideOverlay();
}

// ─────────────────────────────────────────────────────────────────────────────
//  Gentle-mode: countdown + override
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Starts the 10-second countdown.  After it expires the user is permitted to
 * tap "Continue anyway".  The overlay remains visible during this window –
 * only the button becomes enabled.
 */
function _startGentleCountdown(sessionId: string): void {
  _clearCountdown();
  useBlockingStore.getState().setCountingDown(true);

  _countdownTimer = setTimeout(() => {
    useBlockingStore.getState().setCountingDown(false);
    // Countdown finished → the UI now shows the "Continue anyway" button.
    // The user must still consciously tap it; we don't auto-dismiss.
  }, GENTLE_COUNTDOWN_MS);
}

function _clearCountdown(): void {
  if (_countdownTimer) {
    clearTimeout(_countdownTimer);
    _countdownTimer = null;
  }
  useBlockingStore.getState().setCountingDown(false);
}

/**
 * Called when the user taps "Continue anyway" after the gentle countdown.
 * Grants a temporary pass-through window and hides the overlay.
 *
 * @param durationMs  Pass-through window length (default 5 min).
 */
async function grantGentleOverride(
  sessionId: string,
  durationMs: number = DEFAULT_OVERRIDE_DURATION_MS,
): Promise<void> {
  const until = Date.now() + durationMs;

  // Update JS store
  useBlockingStore.getState().setTempOverride(sessionId, until);
  useBlockingStore.getState().incrementOverrideCount(sessionId);

  // Update native layer (so AccessibilityService respects the override)
  if (Platform.OS === 'android') {
    await Promise.all([
      AppBlockingNativeModule.allowTemporaryOverride(sessionId, durationMs),
      AppBlockingNativeModule.incrementOverrideCount(sessionId),
    ]);
  }

  dismissOverlay();
}

// ─────────────────────────────────────────────────────────────────────────────
//  Native → JS event subscriptions
// ─────────────────────────────────────────────────────────────────────────────

function _subscribeToNativeEvents(): void {
  if (!emitter) return;

  // AccessibilityService detected a blocked app
  _detectionSubscription = emitter.addListener<BlockedAppDetectedEvent>(
    'onBlockedAppDetected',
    (event) => {
      // Sync the session into the JS store if it arrived from a cold-start
      const store = useBlockingStore.getState();
      if (!store.getActiveSession(event.packageName)) {
        store.upsertSession({
          id:                event.sessionId,
          packageName:       event.packageName,
          appName:           event.appName,
          mode:              event.mode,
          startedAt:         Date.now(),
          durationMs:        event.sessionEndTime > 0
                               ? event.sessionEndTime - Date.now()
                               : 0,
          overrideCount:     0,
          tempOverrideUntil: 0,
        });
      }
      triggerOverlay(event);
    },
  );

  // Session timed out natively
  _expirySubscription = emitter.addListener<{ sessionId: string }>(
    'onSessionExpired',
    ({ sessionId }) => {
      useBlockingStore.getState().removeSession(sessionId);
    },
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Internal helpers
// ─────────────────────────────────────────────────────────────────────────────

async function _syncBlockedAppsToNative(): Promise<void> {
  if (Platform.OS !== 'android') return;

  const { blockedApps } = useBlockingStore.getState();
  await AppBlockingNativeModule.syncBlockedApps(
    blockedApps.map((app) => ({
      packageName:       app.packageName,
      appName:           app.appName,
      mode:              app.mode,
      scheduleDays:      app.schedule?.days      ?? [],
      scheduleStartHour: app.schedule?.startHour ?? 0,
      scheduleEndHour:   app.schedule?.endHour   ?? 0,
    })),
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Whitelist management
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Adds a package to the user whitelist.  Whitelisted apps cannot be blocked
 * and are immediately removed from the blocked list + any active sessions.
 * After adding, re-syncs the blocked list to native so the AccessibilityService
 * stops intercepting that package.
 *
 * Common use-cases:
 *  • User manually whitelists a communication app (e.g. WhatsApp) they need.
 *  • App auto-whitelists a package after detecting it is a phone/dialler OEM
 *    variant not in the built-in SYSTEM_WHITELIST.
 */
async function addToWhitelist(packageName: string): Promise<void> {
  if (SYSTEM_WHITELIST.has(packageName)) return; // already system-exempt, nothing to do
  useBlockingStore.getState().addToWhitelist(packageName, 'user');
  await _syncBlockedAppsToNative(); // re-sync: whitelisted app removed from blocked list
}

/**
 * Removes a package from the user whitelist.
 * The app can be re-blocked after calling this.
 */
function removeFromWhitelist(packageName: string): void {
  useBlockingStore.getState().removeFromWhitelist(packageName);
}

/**
 * Returns true if [packageName] is in the user-configurable whitelist.
 * Use isSystemWhitelisted() for the OS-level check.
 */
function isUserWhitelisted(packageName: string): boolean {
  return useBlockingStore.getState().isWhitelisted(packageName);
}

// ─────────────────────────────────────────────────────────────────────────────
//  Utility helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Returns true if [packageName] is in the permanent system whitelist.
 * These packages are always exempt regardless of user configuration.
 * The AccessibilityService enforces this independently in Kotlin.
 */
function isSystemWhitelisted(packageName: string): boolean {
  return SYSTEM_WHITELIST.has(packageName);
}

/**
 * Calculates the remaining ms in a session.
 * Returns Infinity for indefinite sessions, 0 if expired.
 */
function sessionRemainingMs(session: BlockSession): number {
  if (session.durationMs === 0) return Infinity;
  const elapsed = Date.now() - session.startedAt;
  return Math.max(0, session.durationMs - elapsed);
}

/**
 * Returns an inline "block stats" snapshot for the overlay or settings screen.
 */
function getBlockStats(packageName: string) {
  const { blockedApps, sessions } = useBlockingStore.getState();
  const app     = blockedApps.find((a) => a.packageName === packageName);
  const session = sessions.find(
    (s) => s.packageName === packageName && s.durationMs === 0
          ? true
          : Date.now() <= s.startedAt + s.durationMs,
  );
  return {
    isBlocked:     Boolean(app),
    mode:          app?.mode ?? null,
    overrideCount: session?.overrideCount ?? 0,
    remainingMs:   session ? sessionRemainingMs(session) : 0,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
//  Public API
// ─────────────────────────────────────────────────────────────────────────────

export const AppBlockingService = {
  // Bootstrap
  init,
  destroy,

  // Permission
  isAccessibilityEnabled,
  openAccessibilitySettings,

  // Blocked-app CRUD
  addBlockedApp,
  removeBlockedApp,
  updateBlockedApp,

  // Whitelist
  addToWhitelist,
  removeFromWhitelist,
  isUserWhitelisted,
  isSystemWhitelisted,

  // Sessions
  startSession,
  endSession,
  sessionRemainingMs,

  // Overlay
  triggerOverlay,
  dismissOverlay,

  // Gentle-mode
  grantGentleOverride,

  // Utilities
  pickReflectionQuestion,
  getBlockStats,

  // Constants
  GENTLE_COUNTDOWN_MS,
  DEFAULT_OVERRIDE_DURATION_MS,
  SYSTEM_WHITELIST,
} as const;
