/**
 * notificationService.ts
 *
 * Full Expo Notifications integration for UnPlug.
 *
 * ─── Install (run once) ──────────────────────────────────────────────────────
 *   npx expo install expo-notifications expo-task-manager expo-background-fetch
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * Five notification types
 * ──────────────────────
 *  1. dailyGoalAlert       – Immediate; fired by screen-time monitoring when
 *                             usage hits 80 % of the daily budget.
 *  2. streakReminder       – Scheduled daily at 23:00 when the user has an
 *                             active streak and has not yet checked in.
 *  3. morningCheckIn       – Repeating daily at the user's chosen hour.
 *  4. eveningReflection    – Repeating daily at the user's chosen hour.
 *  5. weeklyReport         – Every Sunday at 18:00.
 *
 * Batching
 * ────────
 * When settings.batching.enabled is true, non-urgent notifications are written
 * to notificationBatchQueue instead of fired immediately. The background task
 * (batchDeliveryTask) flushes the queue at each delivery window.
 *
 * Identifier persistence
 * ──────────────────────
 * scheduleNotificationAsync returns a unique string identifier.  We store
 * those in a dedicated MMKV instance so we can cancel / replace them when
 * the user updates their preferences.
 */

import * as Notifications from 'expo-notifications';
import { Platform }       from 'react-native';
import { MMKV }           from 'react-native-mmkv';

import { notificationBatchQueue } from './notificationBatchQueue';
import type { NotificationPrefs } from '../store/settingsStore';

// ─────────────────────────────────────────────────────────────────────────────
//  Android notification channels
// ─────────────────────────────────────────────────────────────────────────────

export const CHANNEL = {
  ALERTS:   'unplug-alerts',    // goal overage — high importance
  REMINDERS:'unplug-reminders', // streaks, check-ins — default importance
  REPORTS:  'unplug-reports',   // weekly report — low importance
} as const;

// ─────────────────────────────────────────────────────────────────────────────
//  Identifier storage  (MMKV id: 'unplug-notif-ids')
// ─────────────────────────────────────────────────────────────────────────────

const idStore = new MMKV({ id: 'unplug-notif-ids' });

const ID_KEYS = {
  MORNING:  'id.morning',
  EVENING:  'id.evening',
  WEEKLY:   'id.weekly',
  STREAK:   'id.streak',
} as const;

function saveId(key: string, id: string): void {
  idStore.set(key, id);
}

function loadId(key: string): string | null {
  return idStore.getString(key) ?? null;
}

async function cancelStored(key: string): Promise<void> {
  const id = loadId(key);
  if (id) {
    try {
      await Notifications.cancelScheduledNotificationAsync(id);
    } catch {
      // May already be gone — ignore
    }
    idStore.delete(key);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  Default handler (shows banners while app is foregrounded)
// ─────────────────────────────────────────────────────────────────────────────

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert:   true,
    shouldPlaySound:   false,
    shouldSetBadge:    false,
  }),
});

// ─────────────────────────────────────────────────────────────────────────────
//  Helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Parse 'HH:MM' → { hour, minute } */
function parseTime(hhmm: string): { hour: number; minute: number } {
  const [h, m] = hhmm.split(':').map(Number);
  return { hour: h ?? 9, minute: m ?? 0 };
}

// ─────────────────────────────────────────────────────────────────────────────
//  Setup
// ─────────────────────────────────────────────────────────────────────────────

/** Create Android notification channels. Safe to call multiple times. */
export async function setupChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;

  await Notifications.setNotificationChannelAsync(CHANNEL.ALERTS, {
    name:        'Goal Alerts',
    description: 'Notifies when you approach your daily screen-time limit',
    importance:  Notifications.AndroidImportance.HIGH,
    sound:       null,
    vibrationPattern: [0, 250, 250, 250],
  });

  await Notifications.setNotificationChannelAsync(CHANNEL.REMINDERS, {
    name:        'Reminders & Check-ins',
    description: 'Streak reminders, morning and evening check-ins',
    importance:  Notifications.AndroidImportance.DEFAULT,
    sound:       null,
  });

  await Notifications.setNotificationChannelAsync(CHANNEL.REPORTS, {
    name:        'Weekly Report',
    description: 'Sunday digital wellness summary',
    importance:  Notifications.AndroidImportance.LOW,
    sound:       null,
  });
}

/**
 * Request push-notification permissions.
 * Returns true if granted, false otherwise.
 * On Android 13+ this also requests the POST_NOTIFICATIONS permission.
 */
export async function requestPermissions(): Promise<boolean> {
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;

  const { status } = await Notifications.requestPermissionsAsync({
    ios: {
      allowAlert: true,
      allowBadge: false,
      allowSound: false,
    },
  });

  return status === 'granted';
}

// ─────────────────────────────────────────────────────────────────────────────
//  1. Daily goal alert  (immediate, high-priority)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Fire an immediate alert when the user has used `pct` of their daily budget.
 * Not batched — goal alerts are time-sensitive.
 *
 * @param pct          0.0 – 1.0  (0.80 = 80 %)
 * @param usedMinutes  Actual minutes used today
 * @param goalMinutes  Daily goal in minutes
 */
export async function fireGoalAlert(
  pct:          number,
  usedMinutes:  number,
  goalMinutes:  number,
): Promise<string | null> {
  const pctLabel   = Math.round(pct * 100);
  const remaining  = goalMinutes - usedMinutes;
  const remLabel   = remaining > 0 ? `${remaining} min remaining.` : 'Goal exceeded.';

  try {
    return await Notifications.scheduleNotificationAsync({
      identifier: `unplug.goal.${Date.now()}`,
      content: {
        title: `⚠️ ${pctLabel}% of your screen-time budget used`,
        body:  `You've used ${usedMinutes} of ${goalMinutes} minutes today. ${remLabel}`,
        data:  { type: 'goalAlert', pct, usedMinutes, goalMinutes },
        ...(Platform.OS === 'android' && { channelId: CHANNEL.ALERTS }),
      },
      trigger: null,   // deliver immediately
    });
  } catch (e) {
    console.warn('[notif] fireGoalAlert failed:', e);
    return null;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  2. Streak reminder  (daily at 23:00)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Schedule (or re-schedule) the daily streak reminder.
 * Cancels any previous instance before creating a new one.
 *
 * @param streakDays  Current streak length (shown in the notification body)
 */
export async function scheduleStreakReminder(streakDays: number): Promise<void> {
  await cancelStored(ID_KEYS.STREAK);
  if (streakDays < 1) return; // no streak — nothing to protect

  try {
    const id = await Notifications.scheduleNotificationAsync({
      identifier: `unplug.streak.${Date.now()}`,
      content: {
        title: '🔥 Don\'t break your streak!',
        body:  `You're on a ${streakDays}-day streak. Check in before midnight to keep it alive.`,
        data:  { type: 'streakReminder', streakDays },
        ...(Platform.OS === 'android' && { channelId: CHANNEL.REMINDERS }),
      },
      trigger: {
        type:    Notifications.SchedulableTriggerInputTypes.CALENDAR,
        repeats: true,
        hour:    23,
        minute:  0,
      },
    });
    saveId(ID_KEYS.STREAK, id);
  } catch (e) {
    console.warn('[notif] scheduleStreakReminder failed:', e);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  3. Morning check-in  (daily at user-chosen time)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Schedule (or re-schedule) the morning check-in.
 * @param hhmm  '09:00'  24-hour format
 */
export async function scheduleMorningCheckIn(hhmm: string): Promise<void> {
  await cancelStored(ID_KEYS.MORNING);

  const { hour, minute } = parseTime(hhmm);

  try {
    const id = await Notifications.scheduleNotificationAsync({
      identifier: `unplug.morning.${Date.now()}`,
      content: {
        title: '🌱 Good morning!',
        body:  'Set your intention for today. What kind of relationship with your phone do you want?',
        data:  { type: 'morningCheckIn' },
        ...(Platform.OS === 'android' && { channelId: CHANNEL.REMINDERS }),
      },
      trigger: {
        type:    Notifications.SchedulableTriggerInputTypes.CALENDAR,
        repeats: true,
        hour,
        minute,
      },
    });
    saveId(ID_KEYS.MORNING, id);
  } catch (e) {
    console.warn('[notif] scheduleMorningCheckIn failed:', e);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  4. Evening reflection  (daily at user-chosen time)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Schedule (or re-schedule) the evening reflection reminder.
 * @param hhmm  '20:00'  24-hour format
 */
export async function scheduleEveningReflection(hhmm: string): Promise<void> {
  await cancelStored(ID_KEYS.EVENING);

  const { hour, minute } = parseTime(hhmm);

  try {
    const id = await Notifications.scheduleNotificationAsync({
      identifier: `unplug.evening.${Date.now()}`,
      content: {
        title: '🌙 Evening reflection',
        body:  'How was your screen time today? Take a moment to notice and reset for tomorrow.',
        data:  { type: 'eveningReflection' },
        ...(Platform.OS === 'android' && { channelId: CHANNEL.REMINDERS }),
      },
      trigger: {
        type:    Notifications.SchedulableTriggerInputTypes.CALENDAR,
        repeats: true,
        hour,
        minute,
      },
    });
    saveId(ID_KEYS.EVENING, id);
  } catch (e) {
    console.warn('[notif] scheduleEveningReflection failed:', e);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  5. Weekly report  (every Sunday at 18:00)
// ─────────────────────────────────────────────────────────────────────────────

/** Schedule (or re-schedule) the Sunday weekly report notification. */
export async function scheduleWeeklyReport(): Promise<void> {
  await cancelStored(ID_KEYS.WEEKLY);

  try {
    const id = await Notifications.scheduleNotificationAsync({
      identifier: `unplug.weekly.${Date.now()}`,
      content: {
        title: '📊 Your weekly digital wellness summary is ready',
        body:  'See how your screen time compares to last week and celebrate your progress.',
        data:  { type: 'weeklyReport' },
        ...(Platform.OS === 'android' && { channelId: CHANNEL.REPORTS }),
      },
      trigger: {
        type:    Notifications.SchedulableTriggerInputTypes.CALENDAR,
        repeats: true,
        weekday: 1,   // 1 = Sunday in Expo's calendar trigger
        hour:    18,
        minute:  0,
      },
    });
    saveId(ID_KEYS.WEEKLY, id);
  } catch (e) {
    console.warn('[notif] scheduleWeeklyReport failed:', e);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  Cancel helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Cancel every scheduled repeating notification managed by this service. */
export async function cancelAllScheduled(): Promise<void> {
  await Promise.all(Object.values(ID_KEYS).map(cancelStored));
}

// ─────────────────────────────────────────────────────────────────────────────
//  Initialise + reschedule
// ─────────────────────────────────────────────────────────────────────────────

/**
 * One-time setup: channels + permissions.
 * Call from App.tsx on mount.
 */
export async function initNotifications(): Promise<boolean> {
  await setupChannels();
  return requestPermissions();
}

/**
 * Cancel all managed notifications then rebuild them from the given prefs.
 *
 * Call when:
 *   • App launches (after permissions granted)
 *   • User toggles a notification type in Settings
 *   • User changes a delivery time in Settings
 *   • Streak count changes (to update the streak-reminder body)
 *
 * @param prefs      Current NotificationPrefs from settingsStore
 * @param streakDays Current streak length from userStore
 */
export async function rescheduleAll(
  prefs:      NotificationPrefs,
  streakDays: number,
): Promise<void> {
  await cancelAllScheduled();

  if (prefs.dailyReminder)   await scheduleMorningCheckIn(prefs.morningCheckInTime  ?? '09:00');
  if (prefs.weeklyReport)    await scheduleEveningReflection(prefs.eveningReflectionTime ?? '20:00');
  if (prefs.weeklyReport)    await scheduleWeeklyReport();
  if (prefs.streakAlerts)    await scheduleStreakReminder(streakDays);
  // goalNudge is fired on-demand by screen-time monitoring (not scheduled here)
}

// ─────────────────────────────────────────────────────────────────────────────
//  Batching-aware fire helper
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Enqueue a notification when batching is enabled, or fire it immediately.
 *
 * Only non-urgent notification types (session complete, challenge complete)
 * should go through this.  Goal alerts and streak reminders bypass batching.
 *
 * @param isBatching  Current batching.enabled from settingsStore
 * @param title
 * @param body
 * @param data        Optional payload passed to notification handlers
 */
export async function fireBatchable(
  isBatching: boolean,
  title:      string,
  body:       string,
  data?:      Record<string, unknown>,
): Promise<void> {
  if (isBatching) {
    notificationBatchQueue.enqueue({ title, body, data });
    return;
  }

  try {
    await Notifications.scheduleNotificationAsync({
      identifier: `unplug.batchable.${Date.now()}`,
      content: {
        title,
        body,
        data,
        ...(Platform.OS === 'android' && { channelId: CHANNEL.REMINDERS }),
      },
      trigger: null,
    });
  } catch (e) {
    console.warn('[notif] fireBatchable failed:', e);
  }
}
