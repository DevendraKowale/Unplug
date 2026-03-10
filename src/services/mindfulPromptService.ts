/**
 * mindfulPromptService.ts
 *
 * Typed access layer over src/data/prompts.json.
 *
 * The three trigger points that show a mindful prompt:
 *
 *   1. Gentle block override attempted
 *        → trigger: 'gentleOverride'  → category: 'reflection'
 *        Call site: appBlockingService (when user taps "Continue anyway")
 *
 *   2. Focus session starts
 *        → trigger: 'focusStart'      → category: 'breathing'
 *        Call site: FocusSessionSheet (handleStart)
 *
 *   3. 30-day challenge check-in opens
 *        → trigger: 'checkIn'         → category: 'grounding'
 *        Call site: ActiveChallengeCard (handleCheckIn, for long challenges)
 *
 * Pending-action bridge
 * ─────────────────────
 * Because MindfulPromptScreen is a navigation destination (not a parent
 * component), the triggering screen can't receive a callback via props.
 * Instead, the service stores a pending action that MindfulPromptScreen
 * consumes via `consumePendingAction()` when the user taps "Continue".
 *
 *   // In the triggering screen:
 *   mindfulPromptService.setPendingAction(() => {
 *     startSession(config);
 *     navigation.navigate('ActiveSession');
 *   });
 *   navigation.navigate('MindfulPrompt', { trigger: 'focusStart' });
 *
 *   // In MindfulPromptScreen "Continue" handler:
 *   const action = mindfulPromptService.consumePendingAction();
 *   action?.();
 */

import rawData from '../data/prompts.json';

// ─────────────────────────────────────────────────────────────────────────────
//  Types
// ─────────────────────────────────────────────────────────────────────────────

export type PromptTrigger  = 'gentleOverride' | 'focusStart' | 'checkIn';
export type PromptCategory = 'reflection' | 'intention' | 'breathing' | 'grounding';

export interface ReflectionPrompt {
  id:           string;
  category:     'reflection' | 'intention';
  text:         string;
  contextNote?: string;
}

export interface BreathingPhase {
  label:       'Inhale' | 'Hold' | 'Exhale';
  duration:    number;     // seconds
  instruction: string;
}

export interface BreathingPrompt {
  id:       string;
  category: 'breathing';
  name:     string;
  text:     string;
  phases:   BreathingPhase[];
  cycles:   number;
}

export interface GroundingStep {
  count:  number;
  sense:  string;
  emoji:  string;
  prompt: string;
  hint:   string;
}

export interface GroundingPrompt {
  id:       string;
  category: 'grounding';
  name:     string;
  text:     string;
  steps:    GroundingStep[];
}

export type MindfulPrompt = ReflectionPrompt | BreathingPrompt | GroundingPrompt;

// ─────────────────────────────────────────────────────────────────────────────
//  Trigger → category mapping
// ─────────────────────────────────────────────────────────────────────────────

const TRIGGER_CATEGORY: Record<PromptTrigger, PromptCategory> = {
  gentleOverride: 'reflection',
  focusStart:     'breathing',
  checkIn:        'grounding',
};

// ─────────────────────────────────────────────────────────────────────────────
//  Data (typed cast from JSON)
// ─────────────────────────────────────────────────────────────────────────────

const DATA = rawData as {
  reflection: ReflectionPrompt[];
  intention:  ReflectionPrompt[];
  breathing:  BreathingPrompt[];
  grounding:  GroundingPrompt[];
};

const ALL: MindfulPrompt[] = [
  ...DATA.reflection,
  ...DATA.intention,
  ...DATA.breathing,
  ...DATA.grounding,
];

// ─────────────────────────────────────────────────────────────────────────────
//  Deterministic "random" — stable within a calendar day, different each day
// ─────────────────────────────────────────────────────────────────────────────

function dailyIndex(arr: MindfulPrompt[], category: PromptCategory): number {
  const dayOfYear = Math.floor(Date.now() / 86_400_000);
  const seed      = dayOfYear ^ category.charCodeAt(0);
  // Simple LCG
  const pseudo    = Math.abs(Math.sin(seed + 1) * 10_000) % 1;
  return Math.floor(pseudo * arr.length);
}

// ─────────────────────────────────────────────────────────────────────────────
//  Pending-action bridge
// ─────────────────────────────────────────────────────────────────────────────

let _pendingAction: (() => void) | null = null;

// ─────────────────────────────────────────────────────────────────────────────
//  Service
// ─────────────────────────────────────────────────────────────────────────────

export const mindfulPromptService = {
  // ── Public API ─────────────────────────────────────────────────────────────

  /** Returns the category that corresponds to a trigger. */
  categoryFor(trigger: PromptTrigger): PromptCategory {
    return TRIGGER_CATEGORY[trigger];
  },

  /** Returns today's prompt for a trigger (deterministic, changes daily). */
  getForTrigger(trigger: PromptTrigger): MindfulPrompt {
    const cat  = TRIGGER_CATEGORY[trigger];
    const pool = this.getAllByCategory(cat);
    const idx  = dailyIndex(pool, cat);
    return pool[idx]!;
  },

  /** Returns a specific prompt by id, or undefined if not found. */
  getById(id: string): MindfulPrompt | undefined {
    return ALL.find((p) => p.id === id);
  },

  /** Returns all prompts in a category. */
  getAllByCategory(category: PromptCategory): MindfulPrompt[] {
    if (category === 'reflection') return DATA.reflection as MindfulPrompt[];
    if (category === 'intention')  return DATA.intention  as MindfulPrompt[];
    if (category === 'breathing')  return DATA.breathing  as MindfulPrompt[];
    return DATA.grounding as MindfulPrompt[];
  },

  // ── Pending-action bridge ──────────────────────────────────────────────────

  /**
   * Store a callback to be executed when the user completes the prompt.
   *
   * Call this BEFORE navigating to MindfulPromptScreen.
   *
   * @example
   *   mindfulPromptService.setPendingAction(() => {
   *     startSession(config);
   *     navigation.navigate('ActiveSession');
   *   });
   *   navigation.navigate('MindfulPrompt', { trigger: 'focusStart' });
   */
  setPendingAction(fn: () => void): void {
    _pendingAction = fn;
  },

  /**
   * Returns and clears the stored pending action.
   * Called from MindfulPromptScreen when the user taps "Continue".
   */
  consumePendingAction(): (() => void) | null {
    const fn = _pendingAction;
    _pendingAction = null;
    return fn;
  },

  /** Returns true if there is a pending action waiting to be consumed. */
  hasPendingAction(): boolean {
    return _pendingAction !== null;
  },
};
