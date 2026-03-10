/**
 * blockStore.ts  —  User-facing focus-session and scheduled-block-rule store.
 *
 * This store operates at the UX layer:
 *   • FocusSession  — what the user consciously starts ("I'm going to focus
 *                     for 25 minutes").  Drives timers, XP awards, and stats.
 *   • ScheduledRule — recurring block windows (e.g. "block Instagram every
 *                     weeknight from 21:00–07:00").
 *
 * Relationship to blockingStore.ts
 * ─────────────────────────────────
 *   blockingStore.ts  →  native enforcement layer (AccessibilityService
 *                        sessions, whitelist, overlay payload).  Low-level.
 *   blockStore.ts     →  user-facing session lifecycle and scheduling.  When
 *                        a focus session starts here, call AppBlockingService
 *                        to propagate it to the native layer.
 *
 * Persisted to MMKV id 'unplug-block' via Zustand persist middleware.
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { makeMmkvAdapter } from './mmkvAdapter';

// ─────────────────────────────────────────────────────────────────────────────
//  Types
// ─────────────────────────────────────────────────────────────────────────────

export type FocusMode =
  | 'pomodoro'   // 25 min work / 5 min break cycle
  | 'deep_work'  // Long uninterrupted block (default 90 min)
  | 'custom'     // User-defined duration
  | 'indefinite' // No timer — runs until manually stopped

// Re-exported from blockingStore to avoid duplication; both stores share the same union.
export type { BlockMode } from './blockingStore';

export interface FocusSession {
  id:   string;
  mode: FocusMode;

  /** Unix ms when the session started. */
  startTime: number;
  /** Planned duration in ms.  0 = indefinite. */
  plannedDurationMs: number;
  /** Unix ms when the session ended (null if still active). */
  endTime: number | null;

  /** Packages that are blocked for the duration of this session. */
  blockedPackages: string[];
  /** How the blocked apps should be handled. */
  blockMode: BlockMode;

  /** Whether the session completed naturally (vs. dismissed early). */
  completed: boolean;
  /** Actual ms spent in the session (set on end). */
  actualDurationMs: number | null;

  /** Session-specific notes added by the user on completion. */
  note: string;
}

export type ScheduleDay = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0=Sun … 6=Sat

export interface ScheduledRule {
  id:    string;
  label: string;

  /** Package names this rule applies to. */
  packageNames: string[];
  blockMode:    BlockMode;

  /** Days of the week this rule is active (empty = every day). */
  days: ScheduleDay[];
  /**
   * 24h hour when the block starts (0–23).
   * When startHour === endHour === 0, treated as all-day.
   */
  startHour: number;
  endHour:   number;

  enabled: boolean;

  /** ISO date string when this rule was created. */
  createdAt: string;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Pomodoro / Deep-work presets
// ─────────────────────────────────────────────────────────────────────────────

export const FOCUS_MODE_DEFAULTS: Record<FocusMode, number> = {
  pomodoro:  25 * 60_000,   // 25 minutes
  deep_work: 90 * 60_000,   // 90 minutes
  custom:    30 * 60_000,   // 30 minutes (user overrides)
  indefinite: 0,            // No timer
} as const;

export const FOCUS_MODE_LABELS: Record<FocusMode, string> = {
  pomodoro:  'Pomodoro (25 min)',
  deep_work: 'Deep Work (90 min)',
  custom:    'Custom',
  indefinite:'Indefinite',
} as const;

// ─────────────────────────────────────────────────────────────────────────────
//  Store shape
// ─────────────────────────────────────────────────────────────────────────────

interface BlockStoreState {
  // ── Persisted ──────────────────────────────────────────────────────────────
  /** Currently active session (null if no session is running). */
  activeSession: FocusSession | null;
  /** All completed and failed past sessions (capped at 200 for storage). */
  sessionHistory: FocusSession[];
  /** Saved scheduled block rules. */
  scheduledRules: ScheduledRule[];

  // ── Focus session lifecycle ───────────────────────────────────────────────

  /**
   * Starts a new focus session.
   * Returns the new session so callers can propagate it to the native layer.
   */
  startSession: (params: {
    mode:             FocusMode;
    plannedDurationMs?: number;   // overrides FOCUS_MODE_DEFAULTS when provided
    blockedPackages:  string[];
    blockMode:        BlockMode;
  }) => FocusSession;

  /**
   * Ends the active session.
   * @param completed  true = finished normally; false = dismissed early.
   * @param note       Optional reflection note.
   */
  endSession: (completed: boolean, note?: string) => FocusSession | null;

  /** Updates the note on the active session (called mid-session if needed). */
  updateSessionNote: (note: string) => void;

  /** Returns the active session or null. */
  getActiveSession: () => FocusSession | null;

  /** Returns session history, newest first. */
  getSessionHistory: (limit?: number) => FocusSession[];

  /** Returns total focus time across all completed sessions (in ms). */
  getTotalFocusMs: () => number;

  /** Returns number of completed sessions. */
  getCompletedCount: () => number;

  // ── Scheduled rules ───────────────────────────────────────────────────────

  addRule:    (rule: Omit<ScheduledRule, 'id' | 'createdAt'>) => string;
  updateRule: (id: string, patch: Partial<Omit<ScheduledRule, 'id' | 'createdAt'>>) => void;
  removeRule: (id: string) => void;
  toggleRule: (id: string) => void;

  /** Returns rules that are active right now (correct day and hour). */
  getActiveRules: () => ScheduledRule[];

  /** Returns rules that apply to a specific package right now. */
  getRulesForPackage: (packageName: string) => ScheduledRule[];

  // ── Utility ───────────────────────────────────────────────────────────────
  reset: () => void;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Helpers
// ─────────────────────────────────────────────────────────────────────────────

function isRuleActiveNow(rule: ScheduledRule): boolean {
  if (!rule.enabled) return false;

  const now  = new Date();
  const day  = now.getDay() as ScheduleDay; // 0 = Sun
  const hour = now.getHours();

  const allDay =
    rule.startHour === 0 && rule.endHour === 0 && rule.days.length === 0;
  if (allDay) return true;

  const dayMatch  = rule.days.length === 0 || rule.days.includes(day);
  const hourMatch =
    rule.startHour === rule.endHour ? true // all-day for matching days
    : rule.startHour < rule.endHour
      ? hour >= rule.startHour && hour < rule.endHour         // same day window
      : hour >= rule.startHour || hour < rule.endHour;        // overnight window

  return dayMatch && hourMatch;
}

const HISTORY_CAP = 200;

// ─────────────────────────────────────────────────────────────────────────────
//  Store
// ─────────────────────────────────────────────────────────────────────────────

export const useBlockStore = create<BlockStoreState>()(
  persist(
    (set, get) => ({
      activeSession:  null,
      sessionHistory: [],
      scheduledRules: [],

      // ── Focus session lifecycle ─────────────────────────────────────────

      startSession: ({ mode, plannedDurationMs, blockedPackages, blockMode }) => {
        const session: FocusSession = {
          id:               `session_${Date.now()}`,
          mode,
          startTime:        Date.now(),
          plannedDurationMs: plannedDurationMs ?? FOCUS_MODE_DEFAULTS[mode],
          endTime:          null,
          blockedPackages,
          blockMode,
          completed:        false,
          actualDurationMs: null,
          note:             '',
        };
        set({ activeSession: session });
        return session;
      },

      endSession: (completed, note = '') => {
        const current = get().activeSession;
        if (!current) return null;

        const endTime        = Date.now();
        const actualDurationMs = endTime - current.startTime;
        const finished: FocusSession = {
          ...current,
          endTime,
          completed,
          actualDurationMs,
          note,
        };

        set((s) => ({
          activeSession:  null,
          sessionHistory: [
            finished,
            ...s.sessionHistory,
          ].slice(0, HISTORY_CAP),
        }));

        return finished;
      },

      updateSessionNote: (note) =>
        set((s) =>
          s.activeSession
            ? { activeSession: { ...s.activeSession, note } }
            : {},
        ),

      getActiveSession: () => get().activeSession,

      getSessionHistory: (limit = 50) =>
        get().sessionHistory.slice(0, limit),

      getTotalFocusMs: () =>
        get().sessionHistory
          .filter((s) => s.completed && s.actualDurationMs != null)
          .reduce((acc, s) => acc + (s.actualDurationMs ?? 0), 0),

      getCompletedCount: () =>
        get().sessionHistory.filter((s) => s.completed).length,

      // ── Scheduled rules ─────────────────────────────────────────────────

      addRule: (rule) => {
        const id = `rule_${Date.now()}`;
        const full: ScheduledRule = { ...rule, id, createdAt: new Date().toISOString() };
        set((s) => ({ scheduledRules: [...s.scheduledRules, full] }));
        return id;
      },

      updateRule: (id, patch) =>
        set((s) => ({
          scheduledRules: s.scheduledRules.map((r) =>
            r.id === id ? { ...r, ...patch } : r,
          ),
        })),

      removeRule: (id) =>
        set((s) => ({
          scheduledRules: s.scheduledRules.filter((r) => r.id !== id),
        })),

      toggleRule: (id) =>
        set((s) => ({
          scheduledRules: s.scheduledRules.map((r) =>
            r.id === id ? { ...r, enabled: !r.enabled } : r,
          ),
        })),

      getActiveRules: () =>
        get().scheduledRules.filter(isRuleActiveNow),

      getRulesForPackage: (packageName) =>
        get().scheduledRules.filter(
          (r) => r.enabled && r.packageNames.includes(packageName),
        ),

      // ── Utility ─────────────────────────────────────────────────────────

      reset: () =>
        set({ activeSession: null, sessionHistory: [], scheduledRules: [] }),
    }),

    {
      name:    'unplug-block-store',
      storage: createJSONStorage(() => makeMmkvAdapter('unplug-block')),
      partialize: (s) => ({
        // Don't persist an actively-running session: if the process was killed
        // mid-session the timer is invalid.  Persist history and rules only.
        sessionHistory: s.sessionHistory,
        scheduledRules: s.scheduledRules,
      }),
    },
  ),
);

// ─────────────────────────────────────────────────────────────────────────────
//  Selectors
// ─────────────────────────────────────────────────────────────────────────────

export const blockSelectors = {
  isSessionActive: () => useBlockStore.getState().activeSession !== null,
  totalFocusMs:    () => useBlockStore.getState().getTotalFocusMs(),
  completedCount:  () => useBlockStore.getState().getCompletedCount(),
  activeRuleCount: () => useBlockStore.getState().getActiveRules().length,
};
