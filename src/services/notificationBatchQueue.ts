/**
 * notificationBatchQueue.ts
 *
 * MMKV-backed queue for non-urgent notifications.
 *
 * When batching is enabled, `fireBatchable` in notificationService calls
 * `notificationBatchQueue.enqueue()` instead of firing immediately.
 * The background task (batchDeliveryTask) calls `dequeueAll()` + `clear()`
 * at each delivery window.
 *
 * Storage key: 'unplug-notif-queue'  (MMKV id: 'unplug-notif-queue')
 * Format: JSON array of QueuedNotification
 */

import { MMKV } from 'react-native-mmkv';

// ─────────────────────────────────────────────────────────────────────────────
//  Types
// ─────────────────────────────────────────────────────────────────────────────

export interface QueuedNotification {
  title:     string;
  body:      string;
  data?:     Record<string, unknown>;
  /** ISO timestamp of when the notification was enqueued */
  queuedAt:  string;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Storage
// ─────────────────────────────────────────────────────────────────────────────

const QUEUE_KEY   = 'queue';
const queueStore  = new MMKV({ id: 'unplug-notif-queue' });

function readQueue(): QueuedNotification[] {
  try {
    const raw = queueStore.getString(QUEUE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as QueuedNotification[];
  } catch {
    return [];
  }
}

function writeQueue(items: QueuedNotification[]): void {
  queueStore.set(QUEUE_KEY, JSON.stringify(items));
}

// ─────────────────────────────────────────────────────────────────────────────
//  Public API
// ─────────────────────────────────────────────────────────────────────────────

export const notificationBatchQueue = {
  /**
   * Add a notification to the queue.
   * Called by `fireBatchable` in notificationService.
   */
  enqueue(item: Omit<QueuedNotification, 'queuedAt'>): void {
    const queue = readQueue();
    queue.push({ ...item, queuedAt: new Date().toISOString() });
    writeQueue(queue);
  },

  /**
   * Return all queued items without removing them.
   * Useful for peeking at queue length in UI.
   */
  peek(): QueuedNotification[] {
    return readQueue();
  },

  /**
   * Return all queued items and clear the queue atomically.
   * Called by the batch delivery task when a window fires.
   */
  dequeueAll(): QueuedNotification[] {
    const items = readQueue();
    writeQueue([]);
    return items;
  },

  /** Empty the queue without returning items. */
  clear(): void {
    writeQueue([]);
  },

  /** Number of items currently queued. */
  size(): number {
    return readQueue().length;
  },
};
