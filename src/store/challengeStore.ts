/**
 * challengeStore.ts
 *
 * Manages active challenges, completed challenge history, and the daily
 * check-in journal (one entry per calendar day).
 *
 * Persisted to MMKV id 'unplug-challenges' via Zustand persist middleware.
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { makeMmkvAdapter } from './mmkvAdapter';

// ─────────────────────────────────────────────────────────────────────────────
//  Types
// ─────────────────────────────────────────────────────────────────────────────

export type ChallengeType =
  | 'daily'      // Resets each calendar day
  | 'weekly'     // Resets each Monday
  | 'milestone'; // One-time, never resets

export type ChallengeCategory =
  | 'screen_time'    // Reduce overall screen time
  | 'focus'          // Complete focus sessions
  | 'social'         // Social-media specific
  | 'mindfulness'    // Breathing, journaling, etc.
  | 'streak';        // Streak-based challenges

export type ChallengeStatus = 'active' | 'completed' | 'failed' | 'skipped';

export interface Challenge {
  id:          string;
  title:       string;
  description: string;
  type:        ChallengeType;
  category:    ChallengeCategory;

  /** Numeric goal (e.g. 60 for "60 minutes offline"). */
  target:   number;
  /** Current progress toward the target. */
  progress: number;
  /** Unit for display (e.g. 'minutes', 'sessions', 'days'). */
  unit:     string;

  /** XP awarded on completion. */
  xpReward: number;

  status: ChallengeStatus;

  /** ISO date string when the challenge was added. */
  startedAt: string;
  /** ISO date string when the challenge was completed/failed. null if ongoing. */
  resolvedAt: string | null;

  /**
   * For daily/weekly challenges: ISO date string of the period start.
   * Used to determine when the challenge should auto-reset.
   */
  periodStart: string;
}

export interface CompletedChallenge {
  challengeId: string;
  title:       string;
  category:    ChallengeCategory;
  xpEarned:    number;
  completedAt: string; // ISO date string
}

// ── Daily check-in ────────────────────────────────────────────────────────────

export type CheckInMood = 1 | 2 | 3 | 4 | 5;

export interface DailyCheckIn {
  date:             string;         // 'YYYY-MM-DD' key
  completed:        boolean;
  mood:             CheckInMood | null;
  goalMet:          boolean;        // Did user meet their screen-time goal?
  offlineMinutes:   number;         // Actual offline/unplug minutes that day
  focusSessions:    number;         // Focus sessions completed that day
  note:             string;         // Optional freeform reflection
}

// ─────────────────────────────────────────────────────────────────────────────
//  Helpers
// ─────────────────────────────────────────────────────────────────────────────

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function thisWeekStart(): string {
  const d = new Date();
  const day = d.getDay(); // 0 = Sunday
  d.setDate(d.getDate() - day);
  return d.toISOString().slice(0, 10);
}

/** Returns true if a daily challenge belongs to the current day. */
function isDailyActive(c: Challenge): boolean {
  return c.periodStart === todayKey();
}

/** Returns true if a weekly challenge belongs to the current week. */
function isWeeklyActive(c: Challenge): boolean {
  return c.periodStart === thisWeekStart();
}

/** Returns true if a challenge is still in its valid period. */
function isInPeriod(c: Challenge): boolean {
  if (c.type === 'milestone') return true;
  if (c.type === 'daily')     return isDailyActive(c);
  return isWeeklyActive(c);
}

// ─────────────────────────────────────────────────────────────────────────────
//  Preset challenge templates (assigned during onboarding or by the app)
// ─────────────────────────────────────────────────────────────────────────────

export interface ChallengeTemplate {
  id:          string;
  title:       string;
  description: string;
  type:        ChallengeType;
  category:    ChallengeCategory;
  target:      number;
  unit:        string;
  xpReward:    number;
}

export const CHALLENGE_TEMPLATES: readonly ChallengeTemplate[] = [
  // ── Daily ──
  {
    id: 'daily_30_offline',
    title: '30 Minutes Offline',
    description: 'Spend at least 30 minutes offline today.',
    type: 'daily', category: 'screen_time', target: 30, unit: 'minutes', xpReward: 20,
  },
  {
    id: 'daily_no_social_morning',
    title: 'No Social Before 9 AM',
    description: 'Start your morning without social media.',
    type: 'daily', category: 'social', target: 1, unit: 'completion', xpReward: 15,
  },
  {
    id: 'daily_focus_session',
    title: 'One Focus Session',
    description: 'Complete at least one focus session today.',
    type: 'daily', category: 'focus', target: 1, unit: 'sessions', xpReward: 15,
  },
  {
    id: 'daily_journal',
    title: 'Daily Reflection',
    description: 'Write a journal entry and log your mood.',
    type: 'daily', category: 'mindfulness', target: 1, unit: 'entries', xpReward: 10,
  },
  {
    id: 'daily_breath',
    title: 'Mindful Breathing',
    description: 'Complete one breathing exercise.',
    type: 'daily', category: 'mindfulness', target: 1, unit: 'sessions', xpReward: 10,
  },

  // ── Weekly ──
  {
    id: 'weekly_5_focus',
    title: '5 Focus Sessions',
    description: 'Complete 5 focus sessions this week.',
    type: 'weekly', category: 'focus', target: 5, unit: 'sessions', xpReward: 75,
  },
  {
    id: 'weekly_screen_time',
    title: 'Under 14h Screen Time',
    description: 'Keep total screen time under 14 hours this week.',
    type: 'weekly', category: 'screen_time', target: 840, unit: 'minutes', xpReward: 100,
  },
  {
    id: 'weekly_no_social_days',
    title: '3 Low-Social Days',
    description: 'Keep social media under 30 min for 3 days this week.',
    type: 'weekly', category: 'social', target: 3, unit: 'days', xpReward: 80,
  },
  {
    id: 'weekly_streak',
    title: '7-Day Streak',
    description: 'Meet your daily goal every day this week.',
    type: 'weekly', category: 'streak', target: 7, unit: 'days', xpReward: 150,
  },

  // ── Milestones ──
  {
    id: 'milestone_10_sessions',
    title: 'Focus Veteran',
    description: 'Complete 10 focus sessions total.',
    type: 'milestone', category: 'focus', target: 10, unit: 'sessions', xpReward: 200,
  },
  {
    id: 'milestone_30_streak',
    title: '30-Day Warrior',
    description: 'Maintain a 30-day daily goal streak.',
    type: 'milestone', category: 'streak', target: 30, unit: 'days', xpReward: 500,
  },
  {
    id: 'milestone_100_offline',
    title: 'Century Offline',
    description: 'Accumulate 100 hours offline total.',
    type: 'milestone', category: 'screen_time', target: 6_000, unit: 'minutes', xpReward: 400,
  },
] as const;

// ─────────────────────────────────────────────────────────────────────────────
//  Store shape
// ─────────────────────────────────────────────────────────────────────────────

interface ChallengeState {
  // ── Persisted ──────────────────────────────────────────────────────────────
  challenges:          Challenge[];
  completedHistory:    CompletedChallenge[];
  /** Keyed by 'YYYY-MM-DD'. */
  checkIns:            Record<string, DailyCheckIn>;

  // ── Challenge CRUD ────────────────────────────────────────────────────────
  /** Add a new challenge from a template or custom definition. */
  addChallenge: (template: ChallengeTemplate) => string;
  /** Update progress toward a challenge's target. */
  updateProgress: (id: string, delta: number) => void;
  /** Mark a challenge complete manually. */
  completeChallenge: (id: string) => void;
  /** Remove a challenge from the active list. */
  removeChallenge: (id: string) => void;
  /**
   * Resets daily/weekly challenges whose period has expired and re-seeds
   * fresh instances.  Call on app startup and at midnight.
   */
  rotatePeriodChallenges: () => void;
  /** Returns challenges for the current active period. */
  getActiveChallenges: () => Challenge[];
  /** Returns the challenge by id, or undefined. */
  getChallengeById: (id: string) => Challenge | undefined;

  // ── Check-in ──────────────────────────────────────────────────────────────
  /** Records or updates today's check-in. Idempotent — safe to call multiple times. */
  recordCheckIn: (data: Partial<Omit<DailyCheckIn, 'date'>>) => void;
  /** Returns today's check-in or undefined. */
  getTodayCheckIn: () => DailyCheckIn | undefined;
  /** Returns check-ins for the last N days (newest first). */
  getRecentCheckIns: (days: number) => DailyCheckIn[];

  // ── Utility ───────────────────────────────────────────────────────────────
  reset: () => void;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Store
// ─────────────────────────────────────────────────────────────────────────────

export const useChallengeStore = create<ChallengeState>()(
  persist(
    (set, get) => ({
      challenges:       [],
      completedHistory: [],
      checkIns:         {},

      // ── Challenge CRUD ──────────────────────────────────────────────────

      addChallenge: (template) => {
        const id = `${template.id}_${Date.now()}`;
        const challenge: Challenge = {
          id,
          title:        template.title,
          description:  template.description,
          type:         template.type,
          category:     template.category,
          target:       template.target,
          progress:     0,
          unit:         template.unit,
          xpReward:     template.xpReward,
          status:       'active',
          startedAt:    new Date().toISOString(),
          resolvedAt:   null,
          periodStart:  template.type === 'weekly' ? thisWeekStart() : todayKey(),
        };
        set((s) => ({ challenges: [...s.challenges, challenge] }));
        return id;
      },

      updateProgress: (id, delta) => {
        set((s) => ({
          challenges: s.challenges.map((c) => {
            if (c.id !== id || c.status !== 'active') return c;
            const newProgress = Math.min(c.progress + delta, c.target);
            const completed   = newProgress >= c.target;
            return {
              ...c,
              progress:   newProgress,
              status:     completed ? 'completed' : 'active',
              resolvedAt: completed ? new Date().toISOString() : null,
            };
          }),
        }));

        // If the update completed the challenge, move it to history
        const updated = get().challenges.find((c) => c.id === id);
        if (updated?.status === 'completed') {
          set((s) => ({
            completedHistory: [
              {
                challengeId: updated.id,
                title:       updated.title,
                category:    updated.category,
                xpEarned:    updated.xpReward,
                completedAt: updated.resolvedAt ?? new Date().toISOString(),
              },
              ...s.completedHistory,
            ],
          }));
        }
      },

      completeChallenge: (id) => {
        const c = get().challenges.find((ch) => ch.id === id);
        if (!c || c.status !== 'active') return;
        const resolvedAt = new Date().toISOString();
        set((s) => ({
          challenges: s.challenges.map((ch) =>
            ch.id === id
              ? { ...ch, progress: ch.target, status: 'completed', resolvedAt }
              : ch,
          ),
          completedHistory: [
            {
              challengeId: c.id,
              title:       c.title,
              category:    c.category,
              xpEarned:    c.xpReward,
              completedAt: resolvedAt,
            },
            ...s.completedHistory,
          ],
        }));
      },

      removeChallenge: (id) =>
        set((s) => ({ challenges: s.challenges.filter((c) => c.id !== id) })),

      rotatePeriodChallenges: () => {
        const now = get().challenges;
        // Identify stale daily/weekly challenges (wrong period)
        const stale = now.filter(
          (c) => c.status === 'active' && !isInPeriod(c),
        );
        if (stale.length === 0) return;

        // Mark stale challenges as failed (they weren't completed in time)
        set((s) => ({
          challenges: s.challenges.map((c) =>
            stale.some((st) => st.id === c.id)
              ? { ...c, status: 'failed', resolvedAt: new Date().toISOString() }
              : c,
          ),
        }));
      },

      getActiveChallenges: () =>
        get().challenges.filter(
          (c) => c.status === 'active' && isInPeriod(c),
        ),

      getChallengeById: (id) => get().challenges.find((c) => c.id === id),

      // ── Check-in ────────────────────────────────────────────────────────

      recordCheckIn: (data) => {
        const date = todayKey();
        set((s) => {
          const existing: DailyCheckIn = s.checkIns[date] ?? {
            date,
            completed:      false,
            mood:           null,
            goalMet:        false,
            offlineMinutes: 0,
            focusSessions:  0,
            note:           '',
          };
          return {
            checkIns: {
              ...s.checkIns,
              [date]: { ...existing, ...data, date },
            },
          };
        });
      },

      getTodayCheckIn: () => get().checkIns[todayKey()],

      getRecentCheckIns: (days) => {
        const result: DailyCheckIn[] = [];
        for (let i = 0; i < days; i++) {
          const d = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10);
          if (get().checkIns[d]) result.push(get().checkIns[d]);
        }
        return result;
      },

      reset: () => set({ challenges: [], completedHistory: [], checkIns: {} }),
    }),

    {
      name:    'unplug-challenge-store',
      storage: createJSONStorage(() => makeMmkvAdapter('unplug-challenges')),
      partialize: (s) => ({
        challenges:       s.challenges,
        completedHistory: s.completedHistory,
        checkIns:         s.checkIns,
      }),
    },
  ),
);

// ─────────────────────────────────────────────────────────────────────────────
//  Selectors
// ─────────────────────────────────────────────────────────────────────────────

export const challengeSelectors = {
  activeCount: () =>
    useChallengeStore.getState().getActiveChallenges().length,

  completedCount: () =>
    useChallengeStore.getState().completedHistory.length,

  todayCheckedIn: () =>
    Boolean(useChallengeStore.getState().getTodayCheckIn()?.completed),

  streakDays: (n = 7) => {
    const checkIns = useChallengeStore.getState().getRecentCheckIns(n);
    return checkIns.filter((c) => c.goalMet).length;
  },
};
