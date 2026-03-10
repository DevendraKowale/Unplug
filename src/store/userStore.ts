/**
 * userStore.ts
 *
 * Single source of truth for the authenticated user's profile, goals,
 * gamification state (XP / level / streak), and onboarding status.
 *
 * Persisted to MMKV id 'unplug-user' via Zustand persist middleware.
 * The overlay / ephemeral UI flags are intentionally excluded from
 * persistence so a crash never leaves the UI in a broken state.
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { makeMmkvAdapter } from './mmkvAdapter';

// ─────────────────────────────────────────────────────────────────────────────
//  XP / Level system
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Cumulative XP required to *reach* each level (0-indexed so index 0 = Lv 1).
 * Gaps between levels grow by 50 XP each step:
 *   Lv 1 → 2 : 100 XP
 *   Lv 2 → 3 : 150 XP
 *   Lv 3 → 4 : 200 XP
 *   …
 * Levels beyond the table cap at the last entry.
 */
export const XP_THRESHOLDS: readonly number[] = [
       0,   // Lv  1  — Seedling
     100,   // Lv  2  — Sprout
     250,   // Lv  3  — Sapling
     450,   // Lv  4  — Grounded
     700,   // Lv  5  — Rooted
   1_000,   // Lv  6  — Mindful
   1_350,   // Lv  7  — Focused
   1_750,   // Lv  8  — Balanced
   2_200,   // Lv  9  — Serene
   2_700,   // Lv 10  — Clear
   3_250,   // Lv 11  — Aware
   3_850,   // Lv 12  — Present
   4_500,   // Lv 13  — Intentional
   5_200,   // Lv 14  — Unhooked
   5_950,   // Lv 15  — Liberated
   6_750,   // Lv 16  — Enlightened
   7_600,   // Lv 17  — Transcendent
   8_500,   // Lv 18  — Digital Monk
   9_450,   // Lv 19  — Inner Pilgrim
  10_450,   // Lv 20  — UnPlugged ✦
] as const;

export const LEVEL_NAMES: readonly string[] = [
  'Seedling', 'Sprout', 'Sapling', 'Grounded', 'Rooted',
  'Mindful', 'Focused', 'Balanced', 'Serene', 'Clear',
  'Aware', 'Present', 'Intentional', 'Unhooked', 'Liberated',
  'Enlightened', 'Transcendent', 'Digital Monk', 'Inner Pilgrim', 'UnPlugged ✦',
] as const;

/** Returns the 1-based level for a given total XP. */
export function xpToLevel(xp: number): number {
  let level = 1;
  for (let i = 1; i < XP_THRESHOLDS.length; i++) {
    if (xp >= XP_THRESHOLDS[i]) level = i + 1;
    else break;
  }
  return level;
}

/** Returns XP progress within the current level (0 – xpForNextLevel). */
export function xpIntoCurrentLevel(xp: number): number {
  const level = xpToLevel(xp);
  const floorXp = XP_THRESHOLDS[level - 1] ?? 0;
  return xp - floorXp;
}

/** Returns total XP required to go from current level to the next. */
export function xpForNextLevel(xp: number): number {
  const level = xpToLevel(xp);
  const nextThreshold = XP_THRESHOLDS[level] ?? XP_THRESHOLDS[XP_THRESHOLDS.length - 1];
  const currentFloor  = XP_THRESHOLDS[level - 1] ?? 0;
  return nextThreshold - currentFloor;
}

// ─────────────────────────────────────────────────────────────────────────────
//  XP award table
// ─────────────────────────────────────────────────────────────────────────────

/** Canonical XP amounts for each in-app action. */
export const XP_AWARDS = {
  completeFocusSession:  15,
  completeChallenge:     50,
  completeDailyCheckin:  10,
  maintainStreak:        20,   // per streak milestone (×7, ×30 …)
  journalEntry:           5,
  hitDailyGoal:          25,
} as const;

export type XpAwardReason = keyof typeof XP_AWARDS;

// ─────────────────────────────────────────────────────────────────────────────
//  Types
// ─────────────────────────────────────────────────────────────────────────────

export interface DailyGoal {
  /** Max daily screen time in minutes (across all apps). 0 = no global limit. */
  maxScreenTimeMinutes: number;
  /** Target offline/unplug minutes per day. */
  offlineTargetMinutes: number;
  /** Target number of focus sessions per day. */
  focusSessionTarget: number;
}

export interface StreakRecord {
  /** Number of consecutive days the user has met their daily goal. */
  current: number;
  /** All-time longest streak (in days). */
  longest: number;
  /** ISO date string of the last day the streak was continued. */
  lastContinuedDate: string | null;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Store shape
// ─────────────────────────────────────────────────────────────────────────────

interface UserState {
  // ── Identity / onboarding ─────────────────────────────────────────────────
  /** Display name entered during onboarding. */
  displayName:  string;
  hasOnboarded: boolean;
  /** App IDs/labels selected during onboarding ("Instagram", "TikTok", …). */
  frequentApps: string[];
  /** Motivation labels selected during onboarding ("Better sleep", …). */
  motivations:  string[];

  // ── Goals ─────────────────────────────────────────────────────────────────
  dailyGoal: DailyGoal;

  // ── Gamification ──────────────────────────────────────────────────────────
  xp:     number;
  streak: StreakRecord;

  // ── Derived (computed on read, NOT stored) ────────────────────────────────
  // These are functions rather than plain fields so they always reflect the
  // current xp without needing an extra setter.
  getLevel:            () => number;
  getLevelName:        () => string;
  getXpIntoLevel:      () => number;
  getXpForNextLevel:   () => number;
  getLevelProgress:    () => number; // 0.0 – 1.0

  // ── Actions ───────────────────────────────────────────────────────────────
  setDisplayName:  (name: string) => void;
  setHasOnboarded: (v: boolean)   => void;
  setDailyGoal:    (goal: Partial<DailyGoal>) => void;

  /**
   * Saves all onboarding answers in one atomic update, then marks
   * hasOnboarded = true.  Call from Screen 5 on completion.
   */
  setOnboardingAnswers: (answers: {
    displayName:    string;
    frequentApps:   string[];
    motivations:    string[];
    dailyGoal:      Partial<DailyGoal>;
  }) => void;

  /** Award XP and return the new total. */
  awardXp: (reason: XpAwardReason) => number;
  /** Add arbitrary XP (for bonus rewards). */
  addXp:   (amount: number) => number;

  /** Call once per day to continue or reset the streak. */
  updateStreak: (goalMet: boolean) => void;

  /** Hard reset — wipes all user data (used in Settings → Reset). */
  reset: () => void;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Default values
// ─────────────────────────────────────────────────────────────────────────────

const DEFAULT_DAILY_GOAL: DailyGoal = {
  maxScreenTimeMinutes: 120,  // 2 hours
  offlineTargetMinutes:  60,  // 1 hour
  focusSessionTarget:     2,
};

const DEFAULT_STREAK: StreakRecord = {
  current:           0,
  longest:           0,
  lastContinuedDate: null,
};

// ─────────────────────────────────────────────────────────────────────────────
//  Store
// ─────────────────────────────────────────────────────────────────────────────

export const useUserStore = create<UserState>()(
  persist(
    (set, get) => ({
      // ── Initial state ──────────────────────────────────────────────────
      displayName:  '',
      hasOnboarded: false,
      frequentApps: [],
      motivations:  [],
      dailyGoal:    DEFAULT_DAILY_GOAL,
      xp:           0,
      streak:       DEFAULT_STREAK,

      // ── Derived ───────────────────────────────────────────────────────
      getLevel:          () => xpToLevel(get().xp),
      getLevelName:      () => LEVEL_NAMES[xpToLevel(get().xp) - 1] ?? 'UnPlugged ✦',
      getXpIntoLevel:    () => xpIntoCurrentLevel(get().xp),
      getXpForNextLevel: () => xpForNextLevel(get().xp),
      getLevelProgress:  () => {
        const into = xpIntoCurrentLevel(get().xp);
        const need = xpForNextLevel(get().xp);
        return need > 0 ? Math.min(into / need, 1) : 1;
      },

      // ── Actions ───────────────────────────────────────────────────────
      setDisplayName:  (name) => set({ displayName: name }),
      setHasOnboarded: (v)    => set({ hasOnboarded: v }),

      setDailyGoal: (patch) =>
        set((s) => ({ dailyGoal: { ...s.dailyGoal, ...patch } })),

      setOnboardingAnswers: ({ displayName, frequentApps, motivations, dailyGoal }) =>
        set((s) => ({
          displayName,
          frequentApps,
          motivations,
          dailyGoal:    { ...s.dailyGoal, ...dailyGoal },
          hasOnboarded: true,
        })),

      awardXp: (reason) => {
        const amount = XP_AWARDS[reason];
        const next = get().xp + amount;
        set({ xp: next });
        return next;
      },

      addXp: (amount) => {
        const next = Math.max(0, get().xp + amount);
        set({ xp: next });
        return next;
      },

      updateStreak: (goalMet) => {
        const today = new Date().toISOString().slice(0, 10);
        const { streak } = get();

        if (!goalMet) {
          // Goal missed — reset streak but preserve longest
          set({ streak: { ...streak, current: 0, lastContinuedDate: today } });
          return;
        }

        const yesterday = new Date(Date.now() - 86_400_000)
          .toISOString()
          .slice(0, 10);

        const isConsecutive =
          streak.lastContinuedDate === yesterday ||
          streak.lastContinuedDate === today; // idempotent same-day call

        const newCurrent = isConsecutive ? streak.current + 1 : 1;
        const newLongest = Math.max(newCurrent, streak.longest);

        set({
          streak: {
            current:           newCurrent,
            longest:           newLongest,
            lastContinuedDate: today,
          },
        });
      },

      reset: () =>
        set({
          displayName:  '',
          hasOnboarded: false,
          frequentApps: [],
          motivations:  [],
          dailyGoal:    DEFAULT_DAILY_GOAL,
          xp:           0,
          streak:       DEFAULT_STREAK,
        }),
    }),

    {
      name:    'unplug-user-store',
      storage: createJSONStorage(() => makeMmkvAdapter('unplug-user')),
      // Derived functions are not serialisable — exclude them from persistence.
      partialize: (s) => ({
        displayName:  s.displayName,
        hasOnboarded: s.hasOnboarded,
        frequentApps: s.frequentApps,
        motivations:  s.motivations,
        dailyGoal:    s.dailyGoal,
        xp:           s.xp,
        streak:       s.streak,
      }),
    },
  ),
);

// ─────────────────────────────────────────────────────────────────────────────
//  Selectors
// ─────────────────────────────────────────────────────────────────────────────

export const userSelectors = {
  level:        () => useUserStore.getState().getLevel(),
  levelName:    () => useUserStore.getState().getLevelName(),
  progress:     () => useUserStore.getState().getLevelProgress(),
  streak:       () => useUserStore.getState().streak.current,
  longestStreak:() => useUserStore.getState().streak.longest,
};
