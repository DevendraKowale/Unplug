/**
 * LIBRARY.ts — The 6 preset challenge specs shown in the Challenge Library.
 *
 * Each spec maps to a ChallengeTemplate that gets passed to
 * challengeStore.addChallenge() when the user taps "Start", plus an optional
 * BlockSchedule that blockStore.addRule() uses to set up the auto-blocking.
 */

import type { LibraryChallengeSpec } from './types';

export const CHALLENGE_LIBRARY: readonly LibraryChallengeSpec[] = [
  // ── 1. No Social Mornings ──────────────────────────────────────────────────
  {
    templateId:   'lib_no_social_mornings',
    title:        'No Social Mornings',
    description:  'Block social apps every morning for 7 days.',
    longDesc:     'Start each day screen-free. Social media is blocked 6–10 AM so your mornings belong to you — not the algorithm.',
    category:     'social',
    target:       7,
    unit:         'days',
    xpReward:     120,
    emoji:        '🌅',
    difficulty:   'Easy',
    durationDays: 7,
    tags:         ['Morning routine', 'Social media', '7 days'],
    blockSchedule: {
      apps:      'social',
      startHour: 6,
      endHour:   10,
      blockMode: 'gentle',
    },
  },

  // ── 2. Phone-Free Dinners ──────────────────────────────────────────────────
  {
    templateId:   'lib_phone_free_dinners',
    title:        'Phone-Free Dinners',
    description:  'Put the phone down every evening for 14 days.',
    longDesc:     'Reclaim mealtime. All apps are blocked 6–8 PM for 14 days so you can be present with the people (and food) in front of you.',
    category:     'mindfulness',
    target:       14,
    unit:         'days',
    xpReward:     200,
    emoji:        '🍽️',
    difficulty:   'Easy',
    durationDays: 14,
    tags:         ['Evenings', 'Presence', '14 days'],
    blockSchedule: {
      apps:      'all',
      startHour: 18,
      endHour:   20,
      blockMode: 'gentle',
    },
  },

  // ── 3. 1-Hour Daily Detox ─────────────────────────────────────────────────
  {
    templateId:   'lib_1hr_daily_detox',
    title:        '1-Hour Daily Detox',
    description:  'One hard-blocked hour offline every day for 30 days.',
    longDesc:     'Build the habit. Choose your hour, lock your phone away, and prove to yourself you don\'t need it. Hard block — no override.',
    category:     'screen_time',
    target:       30,
    unit:         'days',
    xpReward:     350,
    emoji:        '🧘',
    difficulty:   'Medium',
    durationDays: 30,
    tags:         ['Daily habit', 'Hard block', '30 days'],
    blockSchedule: {
      apps:      'all',
      startHour: 20,
      endHour:   21,
      blockMode: 'hard',
    },
  },

  // ── 4. 7-Day Reset ────────────────────────────────────────────────────────
  {
    templateId:   'lib_7day_reset',
    title:        '7-Day Reset',
    description:  '2-hour block + no social apps all day for 7 days.',
    longDesc:     'A complete week of intentional phone use. Two hours are hard-blocked each day and social media is gently blocked 24/7 for the full 7 days.',
    category:     'social',
    target:       7,
    unit:         'days',
    xpReward:     250,
    emoji:        '🔄',
    difficulty:   'Medium',
    durationDays: 7,
    tags:         ['Social detox', 'Intensive', '7 days'],
    blockSchedule: {
      apps:      'social',
      startHour: 0,
      endHour:   0,   // 0–0 = all-day
      blockMode: 'gentle',
    },
  },

  // ── 5. 30-Day Reboot ──────────────────────────────────────────────────────
  {
    templateId:   'lib_30day_reboot',
    title:        '30-Day Reboot',
    description:  'Progressive limits over 30 days — the full reset.',
    longDesc:     'Week 1: gentle morning block. Week 2: add evening block. Week 3–4: hard mode all day. Gradually rewire your relationship with your phone over a full month.',
    category:     'screen_time',
    target:       30,
    unit:         'days',
    xpReward:     750,
    emoji:        '🚀',
    difficulty:   'Hard',
    durationDays: 30,
    tags:         ['Progressive', 'Intensive', '30 days', 'Best results'],
    blockSchedule: {
      apps:      'all',
      startHour: 21,
      endHour:   8,   // overnight: 9 PM → 8 AM
      blockMode: 'hard',
    },
  },

  // ── 6. Custom Challenge ───────────────────────────────────────────────────
  {
    templateId:   'lib_custom',
    title:        'Custom Challenge',
    description:  'Design your own challenge from scratch.',
    longDesc:     'Choose exactly which apps to block, when, and for how long. Build a challenge that fits your life.',
    category:     'screen_time',
    target:       1,
    unit:         'days',
    xpReward:     0,
    emoji:        '✏️',
    difficulty:   'Easy',
    durationDays: 7,
    tags:         ['Flexible', 'Your rules'],
    isCustom:     true,
  },
];
