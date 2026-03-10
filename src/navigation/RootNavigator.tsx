import React, { useCallback, useEffect, useRef, useState } from 'react';
import { NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import TabNavigator               from './TabNavigator';
import { RootStackParamList }     from './types';
import { useUserStore }           from '../store/userStore';
import { useBlockingStore }       from '../store/blockingStore';
import OnboardingNavigator        from '../screens/Onboarding';
import ActiveSessionScreen        from '../screens/ActiveSession';
import ChallengeBuilder           from '../screens/Challenges/ChallengeBuilder';
import SettingsScreen             from '../screens/Settings';
import MindfulPromptScreen        from '../screens/MindfulPrompt';
import OfflineActivitiesScreen    from '../screens/OfflineActivities';
import SessionBanner              from '../components/SessionBanner';

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootNavigator() {
  const hasOnboarded = useUserStore((s) => s.hasOnboarded);
  const navRef       = useNavigationContainerRef<RootStackParamList>();
  const [currentRoute, setCurrentRoute] = useState<string | undefined>();

  // Track the last overlay we acted on so we don't navigate twice for the same event
  const lastOverlaySessionId = useRef<string | null>(null);

  // When a gentle block fires, automatically open the offline activities screen
  useEffect(() => {
    const unsub = useBlockingStore.subscribe((state) => {
      const overlay = state.overlay;
      if (
        overlay &&
        overlay.mode === 'gentle' &&
        overlay.sessionId !== lastOverlaySessionId.current &&
        navRef.isReady()
      ) {
        lastOverlaySessionId.current = overlay.sessionId;
        navRef.navigate('OfflineActivities', { blockedAppName: overlay.appName });
      }
      // Reset tracker when overlay is dismissed
      if (!overlay) {
        lastOverlaySessionId.current = null;
      }
    });
    return unsub;
  }, [navRef]);

  const handleBannerPress = useCallback(() => {
    if (navRef.isReady()) {
      navRef.navigate('ActiveSession');
    }
  }, [navRef]);

  return (
    <>
      <NavigationContainer
        ref={navRef}
        onStateChange={() => setCurrentRoute(navRef.getCurrentRoute()?.name)}
      >
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          {hasOnboarded ? (
            <>
              <Stack.Screen
                name="Tabs"
                component={TabNavigator}
              />
              <Stack.Screen
                name="ActiveSession"
                component={ActiveSessionScreen}
                options={{
                  presentation:   'fullScreenModal',
                  animation:      'slide_from_bottom',
                  gestureEnabled: false,
                }}
              />
              <Stack.Screen
                name="ChallengeBuilder"
                component={ChallengeBuilder}
                options={{
                  presentation: 'fullScreenModal',
                  animation:    'slide_from_bottom',
                }}
              />
              <Stack.Screen
                name="Settings"
                component={SettingsScreen}
                options={{
                  animation: 'slide_from_right',
                }}
              />
              <Stack.Screen
                name="MindfulPrompt"
                component={MindfulPromptScreen}
                options={{
                  presentation: 'fullScreenModal',
                  animation:    'fade',
                }}
              />
              <Stack.Screen
                name="OfflineActivities"
                component={OfflineActivitiesScreen}
                options={{
                  presentation: 'fullScreenModal',
                  animation:    'slide_from_bottom',
                }}
              />
            </>
          ) : (
            <Stack.Screen
              name="Onboarding"
              component={OnboardingNavigator}
              options={{ animation: 'fade' }}
            />
          )}
        </Stack.Navigator>
      </NavigationContainer>

      {/* Persistent session banner renders above the navigator tree */}
      <SessionBanner
        hidden={currentRoute === 'ActiveSession'}
        onPressBanner={handleBannerPress}
      />
    </>
  );
}
