/**
 * Shared types for the onboarding flow.
 * OnboardingData is the local (pre-commit) state held in OnboardingContext.
 */

export interface AppLimit {
  appLabel:   string; // e.g. 'Instagram'
  limitMins:  number; // per-day limit in minutes (0 = no limit)
  enabled:    boolean;
}

export interface OnboardingData {
  /** Screen 2 */
  dailyPhoneHours: number;   // 1–12
  frequentApps:    string[]; // selected app labels

  /** Screen 3 */
  motivations: string[];     // selected goal labels
  customGoal:  string;       // freeform text

  /** Screen 4 */
  dailyScreenTimeHours: number;    // 1–8
  appsWithLimits:       AppLimit[];
}

export const DEFAULT_ONBOARDING_DATA: OnboardingData = {
  dailyPhoneHours:      4,
  frequentApps:         [],
  motivations:          [],
  customGoal:           '',
  dailyScreenTimeHours: 2,
  appsWithLimits:       [],
};
