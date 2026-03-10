/**
 * batchDeliveryTask.ts
 *
 * Background task that flushes the notification batch queue at each
 * user-defined delivery window.
 *
 * ─── How it works ────────────────────────────────────────────────────────────
 *  1. Expo Background Fetch wakes the app (best-effort, OS-controlled frequency).
 *  2. The task reads delivery windows straight from MMKV — Zustand hooks are
 *     unavailable in background context, so we parse the persisted JSON manually.
 *  3. If the current time falls within ±WINDOW_TOLERANCE_MINS of any window,
 *     all queued notifications are dequeued and fired immediately via
 *     expo-notifications.
 *  4. The task returns BackgroundFetch.BackgroundFetchResult.NewData so the OS
 *     knows work was done, or NoData when nothing fired.
 *
 * ─── Registration ────────────────────────────────────────────────────────────
 *  Call `registerBatchTask()` once from App.tsx after permissions are granted.
 *  It is safe to call multiple times — TaskManager deduplicates by task name.
 *
 * ─── Install (once) ──────────────────────────────────────────────────────────
 *   npx expo install expo-background-fetch expo-task-manager
 * ─────────────────────────────────────────────────────────────────────────────
 */

import * as BackgroundFetch from 'expo-background-fetch';
import * as TaskManager     from 'expo-task-manager';
import * as Notifications   from 'expo-notifications';
import { Platform }         from 'react-native';
import { MMKV }             from 'react-native-mmkv';

import { notificationBatchQueue } from '../services/notificationBatchQueue';
import { CHANNEL }                from '../services/notificationService';

// ─────────────────────────────────────────────────────────────────────────────
//  Constants
// ─────────────────────────────────────────────────────────────────────────────

export const BATCH_TASK_NAME        = 'unplug-batch-delivery';
/** How many minutes either side of a window boundary counts as "in-window". */
const WINDOW_TOLERANCE_MINS         = 15;
/** Minimum fetch interval in seconds (BackgroundFetch minimum is ~900 s). */
const FETCH_INTERVAL_SECONDS        = 900; // 15 minutes

// ─────────────────────────────────────────────────────────────────────────────
//  Read settings from MMKV (no React context in background)
// ─────────────────────────────────────────────────────────────────────────────

interface BatchWindow {
  id:    string;
  label: string;
  time:  string; // 'HH:MM'
}

interface PersistedSettings {
  state?: {
    batching?: {
      enabled?: boolean;
      windows?: BatchWindow[];
    };
  };
}

function readBatchWindows(): { enabled: boolean; windows: BatchWindow[] } {
  try {
    const settingsStore = new MMKV({ id: 'unplug-settings' });
    const raw           = settingsStore.getString('unplug-settings-store');
    if (!raw) return { enabled: false, windows: [] };

    const parsed = JSON.parse(raw) as PersistedSettings;
    const batching = parsed?.state?.batching;

    return {
      enabled: batching?.enabled ?? false,
      windows: batching?.windows ?? [],
    };
  } catch {
    return { enabled: false, windows: [] };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  Window-match check
// ─────────────────────────────────────────────────────────────────────────────

function isNearWindow(windows: BatchWindow[]): boolean {
  const now     = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();

  return windows.some((w) => {
    const [h, m]    = w.time.split(':').map(Number);
    const winMins   = (h ?? 0) * 60 + (m ?? 0);
    const diff      = Math.abs(nowMins - winMins);
    // Handle midnight wrap-around (e.g. window at 00:00, now at 23:55)
    const diffWrapped = Math.min(diff, 1440 - diff);
    return diffWrapped <= WINDOW_TOLERANCE_MINS;
  });
}

// ─────────────────────────────────────────────────────────────────────────────
//  Task definition  (must be at module top-level, before registration)
// ─────────────────────────────────────────────────────────────────────────────

TaskManager.defineTask(BATCH_TASK_NAME, async () => {
  try {
    const { enabled, windows } = readBatchWindows();

    if (!enabled) {
      return BackgroundFetch.BackgroundFetchResult.NoData;
    }

    if (!isNearWindow(windows)) {
      return BackgroundFetch.BackgroundFetchResult.NoData;
    }

    const items = notificationBatchQueue.dequeueAll();

    if (items.length === 0) {
      return BackgroundFetch.BackgroundFetchResult.NoData;
    }

    // Build a single digest notification when multiple items are queued
    if (items.length === 1) {
      const item = items[0]!;
      await Notifications.scheduleNotificationAsync({
        identifier: `unplug.batch.${Date.now()}`,
        content: {
          title: item.title,
          body:  item.body,
          data:  item.data,
          ...(Platform.OS === 'android' && { channelId: CHANNEL.REMINDERS }),
        },
        trigger: null,
      });
    } else {
      // Summarise multiple queued items into one digest
      const titles = items.map((i) => `• ${i.title}`).join('\n');
      await Notifications.scheduleNotificationAsync({
        identifier: `unplug.batch.digest.${Date.now()}`,
        content: {
          title: `${items.length} UnPlug updates`,
          body:  titles,
          data:  { type: 'batchDigest', count: items.length },
          ...(Platform.OS === 'android' && { channelId: CHANNEL.REMINDERS }),
        },
        trigger: null,
      });
    }

    return BackgroundFetch.BackgroundFetchResult.NewData;
  } catch (e) {
    console.warn('[batchTask] error:', e);
    return BackgroundFetch.BackgroundFetchResult.Failed;
  }
});

// ─────────────────────────────────────────────────────────────────────────────
//  Registration helper
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Register the batch delivery background task.
 * Safe to call on every app launch — no-ops if already registered.
 */
export async function registerBatchTask(): Promise<void> {
  try {
    const isRegistered = await TaskManager.isTaskRegisteredAsync(BATCH_TASK_NAME);
    if (isRegistered) return;

    await BackgroundFetch.registerTaskAsync(BATCH_TASK_NAME, {
      minimumInterval:     FETCH_INTERVAL_SECONDS,
      stopOnTerminate:     false, // continue after app close (Android)
      startOnBoot:         true,  // resume after device restart (Android)
    });
  } catch (e) {
    // Background fetch not available on all platforms/simulators
    console.warn('[batchTask] registerBatchTask failed:', e);
  }
}

/**
 * Unregister the background task (e.g. when batching is turned off).
 */
export async function unregisterBatchTask(): Promise<void> {
  try {
    const isRegistered = await TaskManager.isTaskRegisteredAsync(BATCH_TASK_NAME);
    if (isRegistered) {
      await BackgroundFetch.unregisterTaskAsync(BATCH_TASK_NAME);
    }
  } catch (e) {
    console.warn('[batchTask] unregisterBatchTask failed:', e);
  }
}
