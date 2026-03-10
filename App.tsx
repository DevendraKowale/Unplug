import 'react-native-gesture-handler';
import './global.css';
// Background task must be imported before any task fires.
import './src/tasks/batchDeliveryTask';

import React, { useCallback, useEffect } from 'react';
import { View, StyleSheet }   from 'react-native';
import { StatusBar }          from 'expo-status-bar';
import { SafeAreaProvider }   from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as SplashScreen      from 'expo-splash-screen';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';

import RootNavigator          from '@/navigation/RootNavigator';
import { initNotifications, rescheduleAll, registerBatchTask } from '@/services/notifications';
import { useSettingsStore }   from '@/store/settingsStore';
import { useUserStore }       from '@/store/userStore';
import { ThemeProvider, useAppTheme } from '@/theme/ThemeContext';

// Keep the splash screen visible until we explicitly hide it
SplashScreen.preventAutoHideAsync().catch(() => {});

// ─────────────────────────────────────────────────────────────────────────────
//  Notification bootstrap (non-rendering)
// ─────────────────────────────────────────────────────────────────────────────

function NotificationBootstrap() {
  const notifications = useSettingsStore((s) => s.notifications);
  const batching      = useSettingsStore((s) => s.batching);
  const streak        = useUserStore((s) => s.streak.current);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const granted = await initNotifications();
      if (!granted || cancelled) return;
      await registerBatchTask();
      await rescheduleAll(notifications, streak);
    })();

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notifications, batching, streak]);

  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Inner app — has access to ThemeContext
// ─────────────────────────────────────────────────────────────────────────────

function AppShell() {
  const { isDark, colors } = useAppTheme();

  // Fade-in after splash hides
  const opacity = useSharedValue(0);

  const onReady = useCallback(async () => {
    // Hide the native splash screen, then fade the app in
    await SplashScreen.hideAsync();
    opacity.value = withTiming(1, { duration: 400 });
  }, [opacity]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[styles.root, { backgroundColor: colors.background }, animStyle]}
      onLayout={onReady}
    >
      <StatusBar
        style={isDark ? 'light' : 'dark'}
        backgroundColor={colors.background}
      />
      <NotificationBootstrap />
      <RootNavigator />
    </Animated.View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Root
// ─────────────────────────────────────────────────────────────────────────────

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ThemeProvider>
          <AppShell />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
