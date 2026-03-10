/**
 * activitiesStore.ts
 *
 * Persists the user's favourite offline-activity IDs.
 * The activity data itself lives in src/data/activities.json.
 *
 * MMKV id: 'unplug-activities'
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { makeMmkvAdapter } from './mmkvAdapter';

interface ActivitiesState {
  favouriteIds: string[];

  isFavourite: (id: string) => boolean;
  toggleFavourite: (id: string) => void;
  reset: () => void;
}

export const useActivitiesStore = create<ActivitiesState>()(
  persist(
    (set, get) => ({
      favouriteIds: [],

      isFavourite: (id) => get().favouriteIds.includes(id),

      toggleFavourite: (id) =>
        set((s) => ({
          favouriteIds: s.favouriteIds.includes(id)
            ? s.favouriteIds.filter((f) => f !== id)
            : [...s.favouriteIds, id],
        })),

      reset: () => set({ favouriteIds: [] }),
    }),
    {
      name:    'unplug-activities-store',
      storage: createJSONStorage(() => makeMmkvAdapter('unplug-activities')),
    },
  ),
);
