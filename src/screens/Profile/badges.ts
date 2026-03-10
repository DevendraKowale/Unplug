/**
 * Badge definitions.
 *
 * Each badge has a static definition (id, title, description, emoji, color)
 * plus an `earned` function that takes live store snapshots and returns boolean.
 */

import type { FocusSession } from '../../store/blockStore';
import type { StreakRecord } from '../../store/userStore';

export interface BadgeDef {
  id:          string;
  title:       string;
  desc:        string;
  emoji:       string;
  /** Background color when earned. */
  color:       string;
  earned: (args: {
    sessions:      FocusSession[];
    totalFocusMs:  number;
    streak:        StreakRecord;
    completedChallenges: number;
  }) => boolean;
}

export const BADGES: BadgeDef[] = [
  {
    id:    'first_focus',
    title: 'First Focus',
    desc:  'Complete your first focus session',
    emoji: '🌱',
    color: '#52B788',
    earned: ({ sessions }) => sessions.some((s) => s.completed),
  },
  {
    id:    'streak_7',
    title: '7-Day Streak',
    desc:  'Maintain a 7-day daily goal streak',
    emoji: '🔥',
    color: '#E9C46A',
    earned: ({ streak }) => streak.longest >= 7,
  },
  {
    id:    'streak_30',
    title: '30-Day Streak',
    desc:  'Maintain a 30-day daily goal streak',
    emoji: '🏆',
    color: '#F4A261',
    earned: ({ streak }) => streak.longest >= 30,
  },
  {
    id:    'night_owl',
    title: 'Night Owl',
    desc:  'Complete a focus session after 10 PM',
    emoji: '🦉',
    color: '#5B8DEF',
    earned: ({ sessions }) =>
      sessions.some((s) => {
        const hour = new Date(s.startTime).getHours();
        return hour >= 22 && s.completed;
      }),
  },
  {
    id:    'morning_person',
    title: 'Morning Person',
    desc:  'Complete a focus session before 7 AM',
    emoji: '🌅',
    color: '#FFB347',
    earned: ({ sessions }) =>
      sessions.some((s) => {
        const hour = new Date(s.startTime).getHours();
        return hour < 7 && s.completed;
      }),
  },
  {
    id:    '100h_offline',
    title: '100 Hours Offline',
    desc:  'Accumulate 100 hours in focus sessions',
    emoji: '🌲',
    color: '#2D6A4F',
    earned: ({ totalFocusMs }) => totalFocusMs >= 100 * 3_600_000,
  },
];
