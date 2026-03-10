/**
 * notifications.ts
 *
 * Public re-export surface for all notification functionality.
 * Import from here rather than the individual files.
 */

export {
  // Setup
  initNotifications,
  setupChannels,
  requestPermissions,

  // Immediate
  fireGoalAlert,

  // Scheduled (repeating)
  scheduleStreakReminder,
  scheduleMorningCheckIn,
  scheduleEveningReflection,
  scheduleWeeklyReport,

  // Cancel
  cancelAllScheduled,

  // Full rebuild from prefs
  rescheduleAll,

  // Batching-aware fire
  fireBatchable,

  // Channel IDs (for consumers that need them)
  CHANNEL,
} from './notificationService';

export type { QueuedNotification } from './notificationBatchQueue';
export { notificationBatchQueue }  from './notificationBatchQueue';

export { registerBatchTask, unregisterBatchTask, BATCH_TASK_NAME } from '../tasks/batchDeliveryTask';
