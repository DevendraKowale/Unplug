/**
 * useFocusSession
 *
 * Single source of truth for the live focus-session countdown.
 * Reads `activeSession` from blockStore, drives a 1-second interval,
 * and exposes derived state + the two lifecycle actions (start / end).
 *
 * Designed to be called from multiple components simultaneously —
 * all callers share the same blockStore subscription, so no double-counting.
 */

import { useEffect, useRef, useCallback } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { useBlockStore, FocusMode, BlockMode, FOCUS_MODE_DEFAULTS } from '../store/blockStore';
import { useUserStore } from '../store/userStore';

// ─────────────────────────────────────────────────────────────────────────────
//  Types
// ─────────────────────────────────────────────────────────────────────────────

export interface StartSessionParams {
  mode:              FocusMode;
  customDurationMs?: number;   // used when mode === 'custom'
  blockedPackages:   string[];
  blockMode:         BlockMode;
}

export interface FocusSessionState {
  isActive:        boolean;
  /** Remaining milliseconds (0 when finished or no session). */
  remainingMs:     number;
  /** Elapsed milliseconds since session start. */
  elapsedMs:       number;
  /** 0.0–1.0 progress through the planned duration. */
  progress:        number;
  /** true when an indefinite session is running (no planned end). */
  isIndefinite:    boolean;
  mode:            FocusMode | null;
  blockMode:       BlockMode | null;
  plannedMs:       number;

  startSession: (params: StartSessionParams) => void;
  endSession:   (completed: boolean, note?: string) => void;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Hook
// ─────────────────────────────────────────────────────────────────────────────

export function useFocusSession(): FocusSessionState {
  const activeSession    = useBlockStore((s) => s.activeSession);
  const storeStartSession = useBlockStore((s) => s.startSession);
  const storeEndSession   = useBlockStore((s) => s.endSession);
  const awardXp           = useUserStore((s)  => s.awardXp);

  // Force re-render every second while a session is active.
  // We use a tiny counter rather than storing remainingMs in state, so the
  // actual value is always computed fresh from the store (avoids drift).
  const tickRef = useRef(0);
  const forceUpdate = useForceUpdate();

  useEffect(() => {
    if (!activeSession) return;

    const interval = setInterval(() => {
      tickRef.current += 1;
      forceUpdate();

      // Auto-complete a timed session when it expires.
      const session = useBlockStore.getState().activeSession;
      if (!session) return;
      if (session.plannedDurationMs === 0) return; // indefinite

      const elapsed = Date.now() - session.startTime;
      if (elapsed >= session.plannedDurationMs) {
        clearInterval(interval);
        useBlockStore.getState().endSession(true);
        awardXp('completeFocusSession');
      }
    }, 1_000);

    return () => clearInterval(interval);
  }, [activeSession?.id]);   // restarts only when a new session begins

  // Handle app returning to foreground: re-check if session already expired.
  useEffect(() => {
    if (!activeSession) return;

    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state !== 'active') return;
      const session = useBlockStore.getState().activeSession;
      if (!session || session.plannedDurationMs === 0) return;
      if (Date.now() - session.startTime >= session.plannedDurationMs) {
        useBlockStore.getState().endSession(true);
        awardXp('completeFocusSession');
      }
    });

    return () => sub.remove();
  }, [activeSession?.id]);

  // ── Derived values ─────────────────────────────────────────────────────────

  if (!activeSession) {
    return {
      isActive:     false,
      remainingMs:  0,
      elapsedMs:    0,
      progress:     0,
      isIndefinite: false,
      mode:         null,
      blockMode:    null,
      plannedMs:    0,
      startSession: (p) => storeStartSession({
        mode:             p.mode,
        plannedDurationMs: p.customDurationMs ?? FOCUS_MODE_DEFAULTS[p.mode],
        blockedPackages:  p.blockedPackages,
        blockMode:        p.blockMode,
      }),
      endSession: storeEndSession,
    };
  }

  const elapsed       = Date.now() - activeSession.startTime;
  const planned       = activeSession.plannedDurationMs;
  const isIndefinite  = planned === 0;
  const remaining     = isIndefinite ? 0 : Math.max(0, planned - elapsed);
  const progress      = isIndefinite ? 0 : Math.min(elapsed / planned, 1);

  return {
    isActive:     true,
    remainingMs:  remaining,
    elapsedMs:    elapsed,
    progress,
    isIndefinite,
    mode:         activeSession.mode,
    blockMode:    activeSession.blockMode,
    plannedMs:    planned,

    startSession: (p) => storeStartSession({
      mode:             p.mode,
      plannedDurationMs: p.customDurationMs ?? FOCUS_MODE_DEFAULTS[p.mode],
      blockedPackages:  p.blockedPackages,
      blockMode:        p.blockMode,
    }),
    endSession: (completed, note) => {
      storeEndSession(completed, note);
      if (completed) awardXp('completeFocusSession');
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────────
//  Tiny force-update helper (avoids adding external deps)
// ─────────────────────────────────────────────────────────────────────────────

import { useState } from 'react';

function useForceUpdate() {
  const [, set] = useState(0);
  return useCallback(() => set((n) => n + 1), []);
}

// ─────────────────────────────────────────────────────────────────────────────
//  Formatting helpers (exported for reuse in UI)
// ─────────────────────────────────────────────────────────────────────────────

/** Formats milliseconds as HH:MM:SS or MM:SS depending on length. */
export function formatCountdown(ms: number): string {
  const totalSec = Math.ceil(ms / 1_000);
  const h = Math.floor(totalSec / 3_600);
  const m = Math.floor((totalSec % 3_600) / 60);
  const s = totalSec % 60;

  const mm = m.toString().padStart(2, '0');
  const ss = s.toString().padStart(2, '0');

  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
