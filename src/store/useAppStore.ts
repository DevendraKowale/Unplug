import { create } from 'zustand';
import { storage } from '@/services/storage';

interface AppState {
  // Screen time settings
  dailyGoalMinutes: number;
  setDailyGoalMinutes: (minutes: number) => void;

  // Session tracking
  sessionCount: number;
  totalUnpluggedMinutes: number;
  incrementSession: (minutes: number) => void;

  // UI
  hasOnboarded: boolean;
  setHasOnboarded: (v: boolean) => void;

  // Theme
  isDarkMode: boolean;
  toggleDarkMode: () => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  dailyGoalMinutes: storage.getNumber('dailyGoalMinutes') ?? 60,
  setDailyGoalMinutes: (minutes) => {
    storage.set('dailyGoalMinutes', minutes);
    set({ dailyGoalMinutes: minutes });
  },

  sessionCount: storage.getNumber('sessionCount') ?? 0,
  totalUnpluggedMinutes: storage.getNumber('totalUnpluggedMinutes') ?? 0,
  incrementSession: (minutes) => {
    const { sessionCount, totalUnpluggedMinutes } = get();
    const newCount   = sessionCount + 1;
    const newMinutes = totalUnpluggedMinutes + minutes;
    storage.set('sessionCount', newCount);
    storage.set('totalUnpluggedMinutes', newMinutes);
    set({ sessionCount: newCount, totalUnpluggedMinutes: newMinutes });
  },

  hasOnboarded: storage.getBoolean('hasOnboarded') ?? false,
  setHasOnboarded: (v) => {
    storage.set('hasOnboarded', v);
    set({ hasOnboarded: v });
  },

  isDarkMode: storage.getBoolean('isDarkMode') ?? false,
  toggleDarkMode: () => {
    const next = !get().isDarkMode;
    storage.set('isDarkMode', next);
    set({ isDarkMode: next });
  },
}));
