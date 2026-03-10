/**
 * settingsStore.ts
 *
 * App-wide settings: notification preferences, batching schedule, and
 * theme choice.  All settings are persisted to MMKV id 'unplug-settings'.
 *
 * Notification batching
 * ─────────────────────
 * Instead of delivering every nudge immediately, UnPlug can group
 * notifications into 1–3 digest windows per day.  The user picks the times
 * and the notification service (not this store) is responsible for the
 * actual scheduling.  This store just holds the preferences.
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { makeMmkvAdapter } from './mmkvAdapter';

// ─────────────────────────────────────────────────────────────────────────────
//  Types
// ─────────────────────────────────────────────────────────────────────────────

export type Theme = 'light' | 'dark' | 'system';

/** 'HH:MM' 24-hour time string, e.g. '08:30'. */
export type TimeString = string;

// ── Per-notification-type toggles ─────────────────────────────────────────────

export interface NotificationPrefs {
  /** Daily reminder to start a focus session. */
  dailyReminder: boolean;
  /** Time at which the daily reminder fires (only when batchingEnabled = false). */
  dailyReminderTime: TimeString;

  /** Notify when a focus session finishes. */
  sessionComplete: boolean;

  /** Alert when a daily streak milestone is reached (3, 7, 14, 30 days…). */
  streakAlerts: boolean;

  /** Notify when a challenge is completed. */
  challengeComplete: boolean;

  /** Nudge when the user is close to hitting (or has missed) their daily goal. */
  goalNudge: boolean;

  /** Weekly summary digest (sent Sunday evening). */
  weeklyReport: boolean;

  /** Gentle reminder when a scheduled block rule becomes active. */
  blockRuleStart: boolean;

  /** Time at which the morning check-in notification fires. */
  morningCheckInTime: TimeString;

  /** Time at which the evening reflection notification fires. */
  eveningReflectionTime: TimeString;
}

// ── Notification batching ──────────────────────────────────────────────────────

export interface BatchWindow {
  /** Unique key, e.g. 'morning', 'evening', or a user-defined label. */
  id:    string;
  label: string;
  time:  TimeString; // '08:00'
}

export interface BatchingSettings {
  /** When true, all non-urgent notifications are queued and delivered at batchTimes. */
  enabled: boolean;
  /**
   * Delivery windows.  Notifications that arrive between windows are held
   * until the next window.  1–3 windows recommended.
   */
  windows: BatchWindow[];
}

// ─────────────────────────────────────────────────────────────────────────────
//  Defaults
// ─────────────────────────────────────────────────────────────────────────────

const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  dailyReminder:     true,
  dailyReminderTime: '09:00',
  sessionComplete:   true,
  streakAlerts:      true,
  challengeComplete: true,
  goalNudge:             true,
  weeklyReport:          true,
  blockRuleStart:        false,
  morningCheckInTime:    '09:00',
  eveningReflectionTime: '20:00',
};

const DEFAULT_BATCH_WINDOWS: BatchWindow[] = [
  { id: 'morning', label: 'Morning',   time: '08:00' },
  { id: 'evening', label: 'Evening',   time: '18:00' },
];

const DEFAULT_BATCHING: BatchingSettings = {
  enabled: false,
  windows: DEFAULT_BATCH_WINDOWS,
};

// ─────────────────────────────────────────────────────────────────────────────
//  Store shape
// ─────────────────────────────────────────────────────────────────────────────

interface SettingsState {
  // ── Persisted ──────────────────────────────────────────────────────────────
  theme:         Theme;
  notifications: NotificationPrefs;
  batching:      BatchingSettings;

  // ── Actions ───────────────────────────────────────────────────────────────

  setTheme: (theme: Theme) => void;

  /** Merge-patches the notification preferences object. */
  setNotifications: (patch: Partial<NotificationPrefs>) => void;

  /** Toggle a single notification type on/off. */
  toggleNotification: (key: keyof NotificationPrefs) => void;

  /** Merge-patches the batching settings. */
  setBatching: (patch: Partial<BatchingSettings>) => void;

  /** Adds or replaces a batch delivery window (matched by id). */
  upsertBatchWindow: (window: BatchWindow) => void;

  /** Removes a delivery window by id. */
  removeBatchWindow: (id: string) => void;

  /** Restores all settings to factory defaults. */
  reset: () => void;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Store
// ─────────────────────────────────────────────────────────────────────────────

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      // ── Initial state ──────────────────────────────────────────────────
      theme:         'system',
      notifications: DEFAULT_NOTIFICATION_PREFS,
      batching:      DEFAULT_BATCHING,

      // ── Actions ────────────────────────────────────────────────────────

      setTheme: (theme) => set({ theme }),

      setNotifications: (patch) =>
        set((s) => ({
          notifications: { ...s.notifications, ...patch },
        })),

      toggleNotification: (key) => {
        const current = get().notifications[key];
        // Only boolean fields make sense to toggle; guard against TimeString
        if (typeof current !== 'boolean') return;
        set((s) => ({
          notifications: {
            ...s.notifications,
            [key]: !current,
          },
        }));
      },

      setBatching: (patch) =>
        set((s) => ({
          batching: { ...s.batching, ...patch },
        })),

      upsertBatchWindow: (window) =>
        set((s) => ({
          batching: {
            ...s.batching,
            windows: [
              ...s.batching.windows.filter((w) => w.id !== window.id),
              window,
            ].sort((a, b) => a.time.localeCompare(b.time)), // keep sorted by time
          },
        })),

      removeBatchWindow: (id) =>
        set((s) => ({
          batching: {
            ...s.batching,
            windows: s.batching.windows.filter((w) => w.id !== id),
          },
        })),

      reset: () =>
        set({
          theme:         'system',
          notifications: DEFAULT_NOTIFICATION_PREFS,
          batching:      DEFAULT_BATCHING,
        }),
    }),

    {
      name:    'unplug-settings-store',
      storage: createJSONStorage(() => makeMmkvAdapter('unplug-settings')),
    },
  ),
);

// ─────────────────────────────────────────────────────────────────────────────
//  Selectors
// ─────────────────────────────────────────────────────────────────────────────

export const settingsSelectors = {
  theme:             () => useSettingsStore.getState().theme,
  isDarkMode:        () => useSettingsStore.getState().theme === 'dark',
  isBatchingEnabled: () => useSettingsStore.getState().batching.enabled,
  batchWindows:      () => useSettingsStore.getState().batching.windows,
  notifEnabled:      (key: keyof NotificationPrefs) =>
    useSettingsStore.getState().notifications[key],
};
