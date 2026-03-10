/**
 * OnboardingContext
 *
 * Holds all cross-screen onboarding state locally until Screen 5 commits
 * the final answers to userStore in one atomic write.
 * Nothing here touches the Zustand store.
 */

import React, { createContext, useContext, useState, useCallback } from 'react';
import {
  OnboardingData,
  DEFAULT_ONBOARDING_DATA,
  AppLimit,
} from './types';

// ─────────────────────────────────────────────────────────────────────────────
//  Context shape
// ─────────────────────────────────────────────────────────────────────────────

interface OnboardingContextValue {
  data: OnboardingData;

  // Screen 2
  setDailyPhoneHours:    (h: number) => void;
  toggleFrequentApp:     (app: string) => void;

  // Screen 3
  toggleMotivation:      (goal: string) => void;
  setCustomGoal:         (text: string) => void;

  // Screen 4
  setDailyScreenTimeHours: (h: number) => void;
  setAppLimits:            (limits: AppLimit[]) => void;
  updateAppLimit:          (appLabel: string, patch: Partial<AppLimit>) => void;
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

// ─────────────────────────────────────────────────────────────────────────────
//  Provider
// ─────────────────────────────────────────────────────────────────────────────

export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<OnboardingData>(DEFAULT_ONBOARDING_DATA);

  const setDailyPhoneHours = useCallback((h: number) => {
    setData((d) => ({ ...d, dailyPhoneHours: h }));
  }, []);

  const toggleFrequentApp = useCallback((app: string) => {
    setData((d) => {
      const has = d.frequentApps.includes(app);
      const frequentApps = has
        ? d.frequentApps.filter((a) => a !== app)
        : [...d.frequentApps, app];
      // Sync appsWithLimits: add new or remove deleted
      const appsWithLimits = frequentApps.map((label) => {
        const existing = d.appsWithLimits.find((l) => l.appLabel === label);
        return existing ?? { appLabel: label, limitMins: 30, enabled: false };
      });
      return { ...d, frequentApps, appsWithLimits };
    });
  }, []);

  const toggleMotivation = useCallback((goal: string) => {
    setData((d) => {
      const has = d.motivations.includes(goal);
      return {
        ...d,
        motivations: has
          ? d.motivations.filter((g) => g !== goal)
          : [...d.motivations, goal],
      };
    });
  }, []);

  const setCustomGoal = useCallback((text: string) => {
    setData((d) => ({ ...d, customGoal: text }));
  }, []);

  const setDailyScreenTimeHours = useCallback((h: number) => {
    setData((d) => ({ ...d, dailyScreenTimeHours: h }));
  }, []);

  const setAppLimits = useCallback((limits: AppLimit[]) => {
    setData((d) => ({ ...d, appsWithLimits: limits }));
  }, []);

  const updateAppLimit = useCallback((appLabel: string, patch: Partial<AppLimit>) => {
    setData((d) => ({
      ...d,
      appsWithLimits: d.appsWithLimits.map((l) =>
        l.appLabel === appLabel ? { ...l, ...patch } : l,
      ),
    }));
  }, []);

  return (
    <OnboardingContext.Provider
      value={{
        data,
        setDailyPhoneHours,
        toggleFrequentApp,
        toggleMotivation,
        setCustomGoal,
        setDailyScreenTimeHours,
        setAppLimits,
        updateAppLimit,
      }}
    >
      {children}
    </OnboardingContext.Provider>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Hook
// ─────────────────────────────────────────────────────────────────────────────

export function useOnboarding(): OnboardingContextValue {
  const ctx = useContext(OnboardingContext);
  if (!ctx) throw new Error('useOnboarding must be used inside <OnboardingProvider>');
  return ctx;
}
