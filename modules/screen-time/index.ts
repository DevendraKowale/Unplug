import { requireNativeModule } from 'expo-modules-core';

// ─── Caller-facing types (used by screenTimeService and consumers) ────────────

/** App category inferred from package name in the TS service layer. */
export type AppCategory = 'social' | 'entertainment' | 'productivity' | 'other';

/** The time window to query. */
export type UsagePeriod = 'today' | 'week' | 'month';

/**
 * Fully-enriched usage record returned by ScreenTimeService.getUsage().
 * Category is NOT present in the native layer — it is added by the TS service.
 */
export interface AppUsage {
  appName:     string;
  packageName: string;
  totalTimeMs: number;
  openCount:   number;
  category:    AppCategory;
}

// ─── Native module interface ──────────────────────────────────────────────────

/**
 * Raw native interface – consumed through screenTimeService, not directly.
 *
 * Android:  Backed by ScreenTimeModule.kt (UsageStatsManager).
 * iOS:      Backed by ScreenTimeModule.swift (stub, see service for mocks).
 */
export interface NativeScreenTimeModule {
  /**
   * Returns true when android.permission.PACKAGE_USAGE_STATS has been
   * granted via Settings → Apps → Special app access → Usage access.
   * Always returns false on iOS (permission model is different).
   */
  hasUsagePermission(): Promise<boolean>;

  /**
   * Opens the system Usage Access settings screen (Android only).
   * No-op on iOS.
   */
  openUsageSettings(): Promise<void>;

  /**
   * Fetches per-app foreground time and open counts.
   * @param period  'today' | 'week' | 'month'
   * Returns an array of raw records; category is added in the TS service.
   */
  getUsageForPeriod(period: string): Promise<RawUsageRecord[]>;
}

/** Raw record returned by the native layer (no category yet). */
export interface RawUsageRecord {
  appName:     string;
  packageName: string;
  totalTimeMs: number;
  openCount:   number;
}

export default requireNativeModule<NativeScreenTimeModule>('ScreenTime');
