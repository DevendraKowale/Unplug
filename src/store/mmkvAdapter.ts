/**
 * mmkvAdapter.ts
 *
 * Shared Zustand `persist` storage adapter backed by MMKV.
 *
 * Each store gets its own MMKV instance (unique `id`) so their key spaces
 * are completely isolated — no risk of one store's key colliding with
 * another's even if they share a key string.
 *
 * Usage:
 *   import { makeMmkvAdapter } from './mmkvAdapter';
 *   const storage = makeMmkvAdapter('unplug-user');
 *   // pass to createJSONStorage(() => storage) inside persist(…)
 */

import { MMKV } from 'react-native-mmkv';
import type { StateStorage } from 'zustand/middleware';

/**
 * Creates a Zustand-compatible StateStorage that reads/writes to an isolated
 * MMKV instance.
 *
 * @param id   Unique MMKV database ID (e.g. 'unplug-user').
 *             Must NOT collide with IDs used in other stores:
 *               'unplug-blocking'  → blockingStore (native enforcement)
 *               'unplug-user'      → userStore
 *               'unplug-challenges'→ challengeStore
 *               'unplug-block'     → blockStore
 *               'unplug-settings'  → settingsStore
 */
export function makeMmkvAdapter(id: string): StateStorage {
  const db = new MMKV({ id });
  return {
    getItem:    (key)        => db.getString(key) ?? null,
    setItem:    (key, value) => db.set(key, value),
    removeItem: (key)        => db.delete(key),
  };
}
