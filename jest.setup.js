// ─────────────────────────────────────────────────────────────────────────────
//  Mock native modules that can't run in Node / jsdom
// ─────────────────────────────────────────────────────────────────────────────

// MMKV — replace with an in-memory Map so Zustand persist works
jest.mock('react-native-mmkv', () => {
  const stores = {};
  const MMKV = jest.fn().mockImplementation(({ id } = {}) => {
    const key = id || '__default__';
    if (!stores[key]) stores[key] = {};
    const store = stores[key];
    return {
      set:       (k, v)  => { store[k] = v; },
      getString: (k)     => store[k] ?? undefined,
      getNumber: (k)     => store[k] ?? undefined,
      getBoolean:(k)     => store[k] ?? undefined,
      delete:    (k)     => { delete store[k]; },
      clearAll:  ()      => { Object.keys(store).forEach((k) => delete store[k]); },
      contains:  (k)     => k in store,
      getAllKeys: ()      => Object.keys(store),
    };
  });
  return { MMKV };
});

// expo-haptics — no-op
jest.mock('expo-haptics', () => ({
  impactAsync:      jest.fn().mockResolvedValue(undefined),
  notificationAsync:jest.fn().mockResolvedValue(undefined),
  selectionAsync:   jest.fn().mockResolvedValue(undefined),
  ImpactFeedbackStyle: { Light: 'Light', Medium: 'Medium', Heavy: 'Heavy' },
  NotificationFeedbackType: { Success: 'Success', Warning: 'Warning', Error: 'Error' },
}));

// expo-notifications — no-op
jest.mock('expo-notifications', () => ({
  setNotificationHandler:      jest.fn(),
  scheduleNotificationAsync:   jest.fn().mockResolvedValue('mock-id'),
  cancelScheduledNotificationAsync: jest.fn().mockResolvedValue(undefined),
  getPermissionsAsync:         jest.fn().mockResolvedValue({ status: 'granted' }),
  requestPermissionsAsync:     jest.fn().mockResolvedValue({ status: 'granted' }),
  setNotificationChannelAsync: jest.fn().mockResolvedValue(undefined),
  AndroidImportance:           { HIGH: 4, DEFAULT: 3, LOW: 2 },
  SchedulableTriggerInputTypes:{ CALENDAR: 'calendar' },
}));

// expo-background-fetch + expo-task-manager — no-op
jest.mock('expo-background-fetch', () => ({
  registerTaskAsync:   jest.fn().mockResolvedValue(undefined),
  unregisterTaskAsync: jest.fn().mockResolvedValue(undefined),
  BackgroundFetchResult: { NewData: 1, NoData: 2, Failed: 3 },
}));
jest.mock('expo-task-manager', () => ({
  defineTask:           jest.fn(),
  isTaskRegisteredAsync:jest.fn().mockResolvedValue(false),
}));

// expo-splash-screen — no-op
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn().mockResolvedValue(undefined),
  hideAsync:            jest.fn().mockResolvedValue(undefined),
}));

// expo-modules-core
jest.mock('expo-modules-core', () => ({
  EventEmitter: jest.fn().mockImplementation(() => ({
    addListener: jest.fn().mockReturnValue({ remove: jest.fn() }),
    removeAllListeners: jest.fn(),
  })),
}));

// Native screen-time module
jest.mock('./modules/screen-time', () => ({
  default: {
    getUsageStats:         jest.fn().mockResolvedValue([]),
    hasUsagePermission:    jest.fn().mockResolvedValue(true),
    openUsageSettings:     jest.fn().mockResolvedValue(undefined),
  },
}));

// Native app-blocking module
jest.mock('./modules/app-blocking', () => ({
  default: {
    syncBlockedApps:        jest.fn().mockResolvedValue(undefined),
    startBlockSession:      jest.fn().mockResolvedValue('mock-session-id'),
    endBlockSession:        jest.fn().mockResolvedValue(undefined),
    allowTemporaryOverride: jest.fn().mockResolvedValue(undefined),
    incrementOverrideCount: jest.fn().mockResolvedValue(undefined),
    isAccessibilityEnabled: jest.fn().mockResolvedValue(false),
    openAccessibilitySettings: jest.fn().mockResolvedValue(undefined),
  },
}));

// react-native-reanimated
jest.mock('react-native-reanimated', () =>
  require('react-native-reanimated/mock'),
);

// Silence noisy act() warnings from async Zustand updates
global.IS_REACT_ACT_ENVIRONMENT = false;
