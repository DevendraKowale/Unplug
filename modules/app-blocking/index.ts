import { requireNativeModule } from 'expo-modules-core';

// ─────────────────────────────────────────────────────────────────────────────
//  Native interface – consumed through appBlockingService, not directly.
// ─────────────────────────────────────────────────────────────────────────────

export interface NativeBlockedApp {
  packageName: string;
  appName: string;
  mode: 'gentle' | 'hard';
  scheduleDays: number[];    // 0=Sun … 6=Sat.  Empty array = every day.
  scheduleStartHour: number; // 0–23.  0 & 24 = all day.
  scheduleEndHour: number;   // 0–23.
}

export interface NativeBlockSession {
  id: string;
  packageName: string;
  appName: string;
  mode: 'gentle' | 'hard';
  startedAt: number;         // epoch ms
  durationMs: number;        // 0 = indefinite
  overrideCount: number;
  tempOverrideUntil: number; // 0 = no active override
}

/** Emitted by the native layer when the AccessibilityService intercepts a blocked app. */
export interface BlockedAppDetectedEvent {
  packageName: string;
  appName: string;
  mode: 'gentle' | 'hard';
  sessionId: string;
  sessionEndTime: number;    // epoch ms.  0 = indefinite.
}

export interface NativeAppBlockingModule {
  /** True when the user has granted Usage Accessibility to UnPlug. */
  isAccessibilityEnabled(): Promise<boolean>;

  /** Opens Settings → Accessibility to let the user enable the service. */
  openAccessibilitySettings(): Promise<void>;

  /**
   * Syncs the current blocked-app list from Zustand/MMKV into the
   * SharedPreferences store that the AccessibilityService reads.
   * Must be called whenever the list changes.
   */
  syncBlockedApps(apps: NativeBlockedApp[]): Promise<void>;

  /**
   * Registers an active blocking session.
   * @param packageName  Target app.
   * @param appName      Display name.
   * @param mode         'gentle' | 'hard'.
   * @param durationMs   Session length.  0 = indefinite.
   * @returns            Unique session ID.
   */
  startBlockSession(
    packageName: string,
    appName: string,
    mode: string,
    durationMs: number,
  ): Promise<string>;

  /** Removes the session; AccessibilityService stops redirecting immediately. */
  endBlockSession(sessionId: string): Promise<void>;

  /**
   * Grants a temporary pass for a gentle-mode app (called after the 10 s
   * countdown completes and the user taps "Continue anyway").
   * @param durationMs  How long the override lasts (default 5 min).
   */
  allowTemporaryOverride(sessionId: string, durationMs: number): Promise<void>;

  /** Increments the override counter on a session (for analytics). */
  incrementOverrideCount(sessionId: string): Promise<void>;
}

export default requireNativeModule<NativeAppBlockingModule>('AppBlocking');
