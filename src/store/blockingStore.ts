/**
 * blockingStore.ts  –  Zustand store for app-blocking state.
 *
 * Persisted slices (blocked apps + sessions) survive app restarts via MMKV.
 * The overlay slice is ephemeral (UI-only) and intentionally excluded from
 * persistence so a crash/restart never leaves the user stuck on an overlay.
 */

import { create } from 'zustand';
import { persist, createJSONStorage, type StateStorage } from 'zustand/middleware';
import { MMKV } from 'react-native-mmkv';

// ─────────────────────────────────────────────────────────────────────────────
//  MMKV adapter for Zustand persist
// ─────────────────────────────────────────────────────────────────────────────

const mmkv = new MMKV({ id: 'unplug-blocking' });

const mmkvStorage: StateStorage = {
  getItem:    (key)        => mmkv.getString(key) ?? null,
  setItem:    (key, value) => mmkv.set(key, value),
  removeItem: (key)        => mmkv.delete(key),
};

// ─────────────────────────────────────────────────────────────────────────────
//  Types
// ─────────────────────────────────────────────────────────────────────────────

export type BlockMode = 'gentle' | 'hard';

/** Whitelist entry – packages the user has explicitly allowed (e.g. during a gentle override). */
export interface WhitelistEntry {
  packageName: string;
  reason: 'system' | 'user';
}

export interface BlockSchedule {
  /** 0 = Sunday … 6 = Saturday.  Empty = every day. */
  days: number[];
  /** 0–23.  When startHour === endHour === 0, treated as all-day. */
  startHour: number;
  endHour: number;
}

export interface BlockedApp {
  packageName: string;
  appName: string;
  mode: BlockMode;
  addedAt: number;
  /** Null = block is always active when a session exists. */
  schedule: BlockSchedule | null;
}

export interface BlockSession {
  id: string;
  packageName: string;
  appName: string;
  mode: BlockMode;
  startedAt: number;
  /** 0 = indefinite. */
  durationMs: number;
  overrideCount: number;
  /** Epoch ms until which the gentle-mode pass-through is valid. 0 = none. */
  tempOverrideUntil: number;
}

/** Payload driving the blocking overlay screen. */
export interface OverlayPayload {
  packageName: string;
  appName: string;
  mode: BlockMode;
  sessionId: string;
  /** Epoch ms when the session ends.  0 = indefinite. */
  sessionEndTime: number;
  reflectionQuestion: string;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Store shape
// ─────────────────────────────────────────────────────────────────────────────

interface BlockingState {
  // ── Persisted ──────────────────────────────────────────────────────────────
  blockedApps: BlockedApp[];
  sessions:    BlockSession[];
  /**
   * User-configurable allowlist.  Entries here bypass the block even when a
   * session is active.  The system-level phone/SMS packages are handled
   * entirely in the Kotlin layer (PERMANENT_WHITELIST) and are never stored
   * here — this list is for apps the user explicitly opts out of blocking.
   */
  whitelist:   WhitelistEntry[];

  // ── Ephemeral UI ──────────────────────────────────────────────────────────
  /** Non-null when the blocking overlay should be shown. */
  overlay: OverlayPayload | null;
  /** True while the 10-second gentle countdown is running. */
  isCountingDown: boolean;

  // ── Blocked-app CRUD ──────────────────────────────────────────────────────
  addBlockedApp:    (app: Omit<BlockedApp, 'addedAt'>) => void;
  removeBlockedApp: (packageName: string) => void;
  updateBlockedApp: (packageName: string, patch: Partial<Omit<BlockedApp, 'packageName'>>) => void;
  isBlocked:        (packageName: string) => boolean;

  // ── Whitelist management ──────────────────────────────────────────────────
  addToWhitelist:    (packageName: string, reason: WhitelistEntry['reason']) => void;
  removeFromWhitelist: (packageName: string) => void;
  isWhitelisted:     (packageName: string) => boolean;

  // ── Session management ────────────────────────────────────────────────────
  upsertSession:          (session: BlockSession) => void;
  removeSession:          (sessionId: string) => void;
  setTempOverride:        (sessionId: string, until: number) => void;
  incrementOverrideCount: (sessionId: string) => void;
  getActiveSession:       (packageName: string) => BlockSession | undefined;
  purgeExpiredSessions:   () => void;

  // ── Overlay ───────────────────────────────────────────────────────────────
  showOverlay:     (payload: OverlayPayload) => void;
  hideOverlay:     () => void;
  setCountingDown: (value: boolean) => void;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Store implementation
// ─────────────────────────────────────────────────────────────────────────────

export const useBlockingStore = create<BlockingState>()(
  persist(
    (set, get) => ({
      // ── Initial state ────────────────────────────────────────────────────
      blockedApps:    [],
      sessions:       [],
      whitelist:      [],
      overlay:        null,
      isCountingDown: false,

      // ── Blocked-app CRUD ─────────────────────────────────────────────────
      addBlockedApp: (app) =>
        set((s) => ({
          blockedApps: [
            ...s.blockedApps.filter((a) => a.packageName !== app.packageName),
            { ...app, addedAt: Date.now() },
          ],
        })),

      removeBlockedApp: (packageName) =>
        set((s) => ({
          blockedApps: s.blockedApps.filter((a) => a.packageName !== packageName),
          // Also clean up any live sessions for this app
          sessions: s.sessions.filter((sess) => sess.packageName !== packageName),
        })),

      updateBlockedApp: (packageName, patch) =>
        set((s) => ({
          blockedApps: s.blockedApps.map((a) =>
            a.packageName === packageName ? { ...a, ...patch } : a,
          ),
        })),

      isBlocked: (packageName) =>
        get().blockedApps.some((a) => a.packageName === packageName),

      // ── Whitelist management ─────────────────────────────────────────────
      addToWhitelist: (packageName, reason) =>
        set((s) => ({
          whitelist: [
            ...s.whitelist.filter((w) => w.packageName !== packageName),
            { packageName, reason },
          ],
          // Remove from blocked list too — a whitelisted app cannot be blocked
          blockedApps: s.blockedApps.filter((a) => a.packageName !== packageName),
          sessions:    s.sessions.filter((sess) => sess.packageName !== packageName),
        })),

      removeFromWhitelist: (packageName) =>
        set((s) => ({
          whitelist: s.whitelist.filter((w) => w.packageName !== packageName),
        })),

      isWhitelisted: (packageName) =>
        get().whitelist.some((w) => w.packageName === packageName),

      // ── Session management ───────────────────────────────────────────────
      upsertSession: (session) =>
        set((s) => ({
          sessions: [
            ...s.sessions.filter((sess) => sess.id !== session.id),
            session,
          ],
        })),

      removeSession: (sessionId) =>
        set((s) => ({
          sessions: s.sessions.filter((sess) => sess.id !== sessionId),
          // Clear overlay if it belongs to this session
          overlay:
            s.overlay?.sessionId === sessionId ? null : s.overlay,
        })),

      setTempOverride: (sessionId, until) =>
        set((s) => ({
          sessions: s.sessions.map((sess) =>
            sess.id === sessionId
              ? { ...sess, tempOverrideUntil: until }
              : sess,
          ),
        })),

      incrementOverrideCount: (sessionId) =>
        set((s) => ({
          sessions: s.sessions.map((sess) =>
            sess.id === sessionId
              ? { ...sess, overrideCount: sess.overrideCount + 1 }
              : sess,
          ),
        })),

      getActiveSession: (packageName) => {
        const now = Date.now();
        return get().sessions.find(
          (sess) =>
            sess.packageName === packageName &&
            (sess.durationMs === 0 || now <= sess.startedAt + sess.durationMs),
        );
      },

      purgeExpiredSessions: () => {
        const now = Date.now();
        set((s) => ({
          sessions: s.sessions.filter(
            (sess) => sess.durationMs === 0 || now <= sess.startedAt + sess.durationMs,
          ),
        }));
      },

      // ── Overlay ──────────────────────────────────────────────────────────
      showOverlay:     (payload) => set({ overlay: payload }),
      hideOverlay:     ()        => set({ overlay: null, isCountingDown: false }),
      setCountingDown: (value)   => set({ isCountingDown: value }),
    }),

    {
      name:    'unplug-blocking-store',
      storage: createJSONStorage(() => mmkvStorage),
      // Persist data slices only; ephemeral UI state is always reset on boot.
      partialize: (state) => ({
        blockedApps: state.blockedApps,
        sessions:    state.sessions,
        whitelist:   state.whitelist,
      }),
    },
  ),
);

// ─────────────────────────────────────────────────────────────────────────────
//  Convenience selectors (use outside components via getState())
// ─────────────────────────────────────────────────────────────────────────────

export const blockingSelectors = {
  getBlockedApp: (pkg: string) =>
    useBlockingStore.getState().blockedApps.find((a) => a.packageName === pkg),

  getActiveSession: (pkg: string) =>
    useBlockingStore.getState().getActiveSession(pkg),

  hasActiveSession: (pkg: string) =>
    Boolean(useBlockingStore.getState().getActiveSession(pkg)),

  isWhitelisted: (pkg: string) =>
    useBlockingStore.getState().isWhitelisted(pkg),

  getUserWhitelist: () =>
    useBlockingStore.getState().whitelist.filter((w) => w.reason === 'user'),
};
