/**
 * src/store/index.ts  —  Barrel export for all Zustand stores.
 *
 * Import stores from here rather than individual files:
 *   import { useUserStore, useBlockStore, useChallengeStore, useSettingsStore } from '@/store';
 *
 * Store          MMKV id               Owns
 * ─────────────────────────────────────────────────────────────────────────
 * userStore      unplug-user           Profile, goals, XP, level, streak
 * challengeStore unplug-challenges     Active/completed challenges, check-ins
 * blockStore     unplug-block          Focus sessions, scheduled block rules
 * settingsStore  unplug-settings       Theme, notification prefs, batching
 * blockingStore  unplug-blocking       Native AccessibilityService state (internal)
 * ─────────────────────────────────────────────────────────────────────────
 * useAppStore    unplug-storage        Legacy — use userStore for new code
 * useJournalStore unplug-storage       Journal entries
 */

// ── New stores ────────────────────────────────────────────────────────────────

export {
  useUserStore,
  userSelectors,
  xpToLevel,
  xpIntoCurrentLevel,
  xpForNextLevel,
  XP_THRESHOLDS,
  XP_AWARDS,
  LEVEL_NAMES,
} from './userStore';
export type {
  DailyGoal,
  StreakRecord,
  XpAwardReason,
} from './userStore';

export {
  useChallengeStore,
  challengeSelectors,
  CHALLENGE_TEMPLATES,
} from './challengeStore';
export type {
  Challenge,
  ChallengeType,
  ChallengeCategory,
  ChallengeStatus,
  ChallengeTemplate,
  CompletedChallenge,
  DailyCheckIn,
  CheckInMood,
} from './challengeStore';

export {
  useBlockStore,
  blockSelectors,
  FOCUS_MODE_DEFAULTS,
  FOCUS_MODE_LABELS,
} from './blockStore';
export type {
  FocusSession,
  FocusMode,
  ScheduledRule,
  ScheduleDay,
  // BlockMode is exported below from blockingStore; not duplicated here.
} from './blockStore';

export {
  useSettingsStore,
  settingsSelectors,
} from './settingsStore';
export type {
  Theme,
  TimeString,
  NotificationPrefs,
  BatchingSettings,
  BatchWindow,
} from './settingsStore';

// ── Native-enforcement store (used internally by AppBlockingService) ───────────

export {
  useBlockingStore,
  blockingSelectors,
} from './blockingStore';
export type {
  BlockedApp,
  BlockSchedule,
  BlockSession,
  OverlayPayload,
  WhitelistEntry,
} from './blockingStore';

// ── Legacy stores (kept for backwards compat; prefer new stores for new code) ──

export { useAppStore }    from './useAppStore';
export { useJournalStore } from './useJournalStore';
export type { JournalEntry } from './useJournalStore';
