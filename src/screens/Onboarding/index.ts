/**
 * OnboardingNavigator — nested stack wrapped in OnboardingProvider.
 * Rendered by RootNavigator when hasOnboarded === false.
 */

import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { OnboardingParamList } from '../../navigation/types';
import { OnboardingProvider } from './OnboardingContext';
import Screen1Welcome     from './Screen1Welcome';
import Screen2UsageHabits from './Screen2UsageHabits';
import Screen3GoalSetting from './Screen3GoalSetting';
import Screen4DailyTarget from './Screen4DailyTarget';
import Screen5Permissions from './Screen5Permissions';

const Stack = createNativeStackNavigator<OnboardingParamList>();

export default function OnboardingNavigator() {
  return (
    <OnboardingProvider>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation:   'slide_from_right',
        }}
      >
        <Stack.Screen name="Screen1Welcome"     component={Screen1Welcome} />
        <Stack.Screen name="Screen2UsageHabits" component={Screen2UsageHabits} />
        <Stack.Screen name="Screen3GoalSetting" component={Screen3GoalSetting} />
        <Stack.Screen name="Screen4DailyTarget" component={Screen4DailyTarget} />
        <Stack.Screen name="Screen5Permissions" component={Screen5Permissions} />
      </Stack.Navigator>
    </OnboardingProvider>
  );
}
