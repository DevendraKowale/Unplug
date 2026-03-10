import type { PromptTrigger } from '../services/mindfulPromptService';

export type RootStackParamList = {
  Onboarding:       undefined;
  Tabs:             undefined;
  /** Full-screen focus timer — presented as a modal over the tab bar. */
  ActiveSession:    undefined;
  /** Full-screen custom challenge builder — presented as a modal. */
  ChallengeBuilder: undefined;
  /** Full-screen settings — navigated to from the Profile tab. */
  Settings:         undefined;
  /**
   * Mindful interstitial shown before block override / focus start / check-in.
   * promptId is optional — omit to get today's prompt for the trigger.
   */
  MindfulPrompt: {
    trigger:   PromptTrigger;
    promptId?: string;
  };
};

export type OnboardingParamList = {
  Screen1Welcome:     undefined;
  Screen2UsageHabits: undefined;
  Screen3GoalSetting: undefined;
  Screen4DailyTarget: undefined;
  Screen5Permissions: undefined;
};

export type TabParamList = {
  Home:       undefined;
  Challenges: undefined;
  Journal:    undefined;
  Stats:      undefined;
  Profile:    undefined;
};
