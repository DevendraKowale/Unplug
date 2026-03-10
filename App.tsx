import 'react-native-gesture-handler';
import './global.css';
// Background task definition must be imported at the top level so
// TaskManager can find it before any task fires.
import './src/tasks/batchDeliveryTask';

import React, { useEffect } from 'react';
import { StatusBar }        from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import RootNavigator          from '@/navigation/RootNavigator';
import { initNotifications, rescheduleAll, registerBatchTask } from '@/services/notifications';
import { useSettingsStore }   from '@/store/settingsStore';
import { useUserStore }       from '@/store/userStore';

function NotificationBootstrap() {
  const notifications = useSettingsStore((s) => s.notifications);
  const batching      = useSettingsStore((s) => s.batching);
  const streak        = useUserStore((s) => s.currentStreak);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const granted = await initNotifications();
      if (!granted || cancelled) return;

      // Register background batch-delivery task
      await registerBatchTask();

      // Build all scheduled notifications from current prefs
      await rescheduleAll(notifications, streak);
    })();

    return () => { cancelled = true; };
    // Re-run whenever the user changes any notification preference or their streak
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notifications, batching, streak]);

  return null;
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="dark" backgroundColor="#F0FAF4" />
        <NotificationBootstrap />
        <RootNavigator />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
