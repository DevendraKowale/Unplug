/**
 * Challenge screen types — UI layer only.
 * These extend the store's ChallengeTemplate with display and scheduling
 * metadata without modifying the store interface.
 */

import type { ChallengeCategory } from '../../store/challengeStore';
import type { BlockMode } from '../../store/blockingStore';

// ─────────────────────────────────────────────────────────────────────────────
//  Difficulty badge
// ─────────────────────────────────────────────────────────────────────────────

export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export const DIFFICULTY_COLOR: Record<Difficulty, string> = {
  Easy:   '#52B788',  // primary green
  Medium: '#E9C46A',  // amber
  Hard:   '#E76F51',  // red-orange
};

export const DIFFICULTY_BG: Record<Difficulty, string> = {
  Easy:   '#E8F8F0',
  Medium: '#FDF6E3',
  Hard:   '#FEF0EE',
};

// ─────────────────────────────────────────────────────────────────────────────
//  Blocking schedule attached to a library challenge
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 'social' → block every package in the social category
 * 'all'    → block all apps in the user's frequentApps list
 * string[] → specific app labels
 */
export type AppTarget = 'social' | 'all' | string[];

export interface BlockSchedule {
  apps:      AppTarget;
  startHour: number;  // 0–23
  endHour:   number;  // 0–23, may be < startHour for overnight windows
  blockMode: BlockMode;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Library challenge specification
// ─────────────────────────────────────────────────────────────────────────────

export interface LibraryChallengeSpec {
  // Mirrors ChallengeTemplate (used when creating a Challenge in the store)
  templateId:   string;
  title:        string;
  description:  string;
  longDesc:     string;         // shown on the card
  category:     ChallengeCategory;
  target:       number;         // numeric goal (usually days)
  unit:         string;
  xpReward:     number;

  // UI-only
  emoji:        string;
  difficulty:   Difficulty;
  durationDays: number;
  tags:         string[];       // shown as chips below the description
  blockSchedule?: BlockSchedule;
  isCustom?:    true;           // marks the "Custom Challenge" card
}

// ─────────────────────────────────────────────────────────────────────────────
//  Custom challenge builder output
// ─────────────────────────────────────────────────────────────────────────────

export interface CustomChallengeConfig {
  name:             string;
  appsToBlock:      string[];
  blockDurationMin: number;   // daily block duration in minutes
  startHour:        number;   // 0–23 when the daily block starts
  totalDays:        number;   // challenge length
  reminderTime:     string;   // 'HH:MM' 24-hour
  blockMode:        BlockMode;
}
