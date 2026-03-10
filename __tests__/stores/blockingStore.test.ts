/**
 * Unit tests for blockingStore
 *
 * Covers:
 *  • addBlockedApp / removeBlockedApp / updateBlockedApp / isBlocked
 *  • addToWhitelist / removeFromWhitelist / isWhitelisted
 *  •   whitelisting an app also removes it from blockedApps + sessions
 *  • upsertSession / removeSession (clears overlay for that session)
 *  • setTempOverride / incrementOverrideCount
 *  • getActiveSession — indefinite (durationMs=0) vs expired
 *  • purgeExpiredSessions
 *  • showOverlay / hideOverlay / setCountingDown
 *  • blockingSelectors convenience helpers
 */

import {
  useBlockingStore,
  blockingSelectors,
  type BlockedApp,
  type BlockSession,
  type OverlayPayload,
} from '../../src/store/blockingStore';

// ─────────────────────────────────────────────────────────────────────────────
//  Helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Reset to a clean initial state between tests (store has no reset() action). */
function resetStore() {
  useBlockingStore.setState({
    blockedApps:    [],
    sessions:       [],
    whitelist:      [],
    overlay:        null,
    isCountingDown: false,
  });
}

function makeApp(pkg = 'com.example.app', mode: BlockedApp['mode'] = 'gentle'): Omit<BlockedApp, 'addedAt'> {
  return { packageName: pkg, appName: 'Example App', mode, schedule: null };
}

function makeSession(overrides: Partial<BlockSession> = {}): BlockSession {
  return {
    id:                'sess-1',
    packageName:       'com.example.app',
    appName:           'Example App',
    mode:              'gentle',
    startedAt:         Date.now(),
    durationMs:        0,          // indefinite by default
    overrideCount:     0,
    tempOverrideUntil: 0,
    ...overrides,
  };
}

function makeOverlay(sessionId = 'sess-1'): OverlayPayload {
  return {
    packageName:        'com.example.app',
    appName:            'Example App',
    mode:               'gentle',
    sessionId,
    sessionEndTime:     0,
    reflectionQuestion: 'Why are you opening this app?',
  };
}

// ─────────────────────────────────────────────────────────────────────────────
//  Blocked-app CRUD
// ─────────────────────────────────────────────────────────────────────────────

describe('addBlockedApp', () => {
  beforeEach(resetStore);

  test('adds an app to blockedApps with an addedAt timestamp', () => {
    const before = Date.now();
    useBlockingStore.getState().addBlockedApp(makeApp());
    const { blockedApps } = useBlockingStore.getState();
    expect(blockedApps).toHaveLength(1);
    expect(blockedApps[0]?.packageName).toBe('com.example.app');
    expect(blockedApps[0]?.addedAt).toBeGreaterThanOrEqual(before);
  });

  test('upserting the same packageName replaces the existing entry', () => {
    useBlockingStore.getState().addBlockedApp(makeApp('com.example.app', 'gentle'));
    useBlockingStore.getState().addBlockedApp(makeApp('com.example.app', 'hard'));
    const { blockedApps } = useBlockingStore.getState();
    expect(blockedApps).toHaveLength(1);
    expect(blockedApps[0]?.mode).toBe('hard');
  });

  test('multiple distinct apps are all stored', () => {
    useBlockingStore.getState().addBlockedApp(makeApp('com.app.one'));
    useBlockingStore.getState().addBlockedApp(makeApp('com.app.two'));
    expect(useBlockingStore.getState().blockedApps).toHaveLength(2);
  });
});

describe('removeBlockedApp', () => {
  beforeEach(resetStore);

  test('removes the app from blockedApps', () => {
    useBlockingStore.getState().addBlockedApp(makeApp('com.example.app'));
    useBlockingStore.getState().removeBlockedApp('com.example.app');
    expect(useBlockingStore.getState().blockedApps).toHaveLength(0);
  });

  test('also removes any live sessions for that app', () => {
    useBlockingStore.getState().addBlockedApp(makeApp('com.example.app'));
    useBlockingStore.getState().upsertSession(makeSession({ packageName: 'com.example.app' }));
    useBlockingStore.getState().removeBlockedApp('com.example.app');
    expect(useBlockingStore.getState().sessions).toHaveLength(0);
  });

  test('removing a non-existent app is a no-op', () => {
    useBlockingStore.getState().addBlockedApp(makeApp('com.app.one'));
    useBlockingStore.getState().removeBlockedApp('com.does.not.exist');
    expect(useBlockingStore.getState().blockedApps).toHaveLength(1);
  });
});

describe('updateBlockedApp', () => {
  beforeEach(resetStore);

  test('patches mode without touching other fields', () => {
    useBlockingStore.getState().addBlockedApp(makeApp('com.example.app', 'gentle'));
    useBlockingStore.getState().updateBlockedApp('com.example.app', { mode: 'hard' });
    const app = useBlockingStore.getState().blockedApps[0];
    expect(app?.mode).toBe('hard');
    expect(app?.appName).toBe('Example App'); // unchanged
  });
});

describe('isBlocked', () => {
  beforeEach(resetStore);

  test('returns true for a blocked app', () => {
    useBlockingStore.getState().addBlockedApp(makeApp('com.example.app'));
    expect(useBlockingStore.getState().isBlocked('com.example.app')).toBe(true);
  });

  test('returns false for an unblocked app', () => {
    expect(useBlockingStore.getState().isBlocked('com.not.blocked')).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
//  Whitelist management
// ─────────────────────────────────────────────────────────────────────────────

describe('whitelist', () => {
  beforeEach(resetStore);

  test('addToWhitelist stores the entry', () => {
    useBlockingStore.getState().addToWhitelist('com.phone.dialer', 'system');
    expect(useBlockingStore.getState().whitelist).toHaveLength(1);
    expect(useBlockingStore.getState().whitelist[0]?.reason).toBe('system');
  });

  test('addToWhitelist removes the app from blockedApps', () => {
    useBlockingStore.getState().addBlockedApp(makeApp('com.example.app'));
    useBlockingStore.getState().addToWhitelist('com.example.app', 'user');
    expect(useBlockingStore.getState().blockedApps).toHaveLength(0);
  });

  test('addToWhitelist also clears sessions for that app', () => {
    useBlockingStore.getState().upsertSession(makeSession({ packageName: 'com.example.app' }));
    useBlockingStore.getState().addToWhitelist('com.example.app', 'user');
    expect(useBlockingStore.getState().sessions).toHaveLength(0);
  });

  test('duplicate whitelist entry replaces the existing one', () => {
    useBlockingStore.getState().addToWhitelist('com.example.app', 'system');
    useBlockingStore.getState().addToWhitelist('com.example.app', 'user');
    expect(useBlockingStore.getState().whitelist).toHaveLength(1);
    expect(useBlockingStore.getState().whitelist[0]?.reason).toBe('user');
  });

  test('removeFromWhitelist removes the entry', () => {
    useBlockingStore.getState().addToWhitelist('com.example.app', 'user');
    useBlockingStore.getState().removeFromWhitelist('com.example.app');
    expect(useBlockingStore.getState().whitelist).toHaveLength(0);
  });

  test('isWhitelisted returns true only for listed apps', () => {
    useBlockingStore.getState().addToWhitelist('com.example.app', 'user');
    expect(useBlockingStore.getState().isWhitelisted('com.example.app')).toBe(true);
    expect(useBlockingStore.getState().isWhitelisted('com.other.app')).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
//  Session management
// ─────────────────────────────────────────────────────────────────────────────

describe('upsertSession', () => {
  beforeEach(resetStore);

  test('adds a new session', () => {
    useBlockingStore.getState().upsertSession(makeSession());
    expect(useBlockingStore.getState().sessions).toHaveLength(1);
  });

  test('replaces a session with the same id', () => {
    useBlockingStore.getState().upsertSession(makeSession({ overrideCount: 0 }));
    useBlockingStore.getState().upsertSession(makeSession({ overrideCount: 2 }));
    expect(useBlockingStore.getState().sessions).toHaveLength(1);
    expect(useBlockingStore.getState().sessions[0]?.overrideCount).toBe(2);
  });
});

describe('removeSession', () => {
  beforeEach(resetStore);

  test('removes the session by id', () => {
    useBlockingStore.getState().upsertSession(makeSession({ id: 'sess-1' }));
    useBlockingStore.getState().removeSession('sess-1');
    expect(useBlockingStore.getState().sessions).toHaveLength(0);
  });

  test('clears the overlay when it belongs to the removed session', () => {
    useBlockingStore.getState().upsertSession(makeSession({ id: 'sess-1' }));
    useBlockingStore.getState().showOverlay(makeOverlay('sess-1'));
    useBlockingStore.getState().removeSession('sess-1');
    expect(useBlockingStore.getState().overlay).toBeNull();
  });

  test('preserves the overlay when it belongs to a different session', () => {
    useBlockingStore.getState().upsertSession(makeSession({ id: 'sess-1' }));
    useBlockingStore.getState().upsertSession(makeSession({ id: 'sess-2', packageName: 'com.other.app' }));
    useBlockingStore.getState().showOverlay(makeOverlay('sess-2'));
    useBlockingStore.getState().removeSession('sess-1');
    expect(useBlockingStore.getState().overlay?.sessionId).toBe('sess-2');
  });
});

describe('setTempOverride', () => {
  beforeEach(resetStore);

  test('sets tempOverrideUntil on the correct session', () => {
    useBlockingStore.getState().upsertSession(makeSession({ id: 'sess-1' }));
    const until = Date.now() + 60_000;
    useBlockingStore.getState().setTempOverride('sess-1', until);
    expect(useBlockingStore.getState().sessions[0]?.tempOverrideUntil).toBe(until);
  });
});

describe('incrementOverrideCount', () => {
  beforeEach(resetStore);

  test('increments overrideCount by 1', () => {
    useBlockingStore.getState().upsertSession(makeSession({ id: 'sess-1', overrideCount: 0 }));
    useBlockingStore.getState().incrementOverrideCount('sess-1');
    useBlockingStore.getState().incrementOverrideCount('sess-1');
    expect(useBlockingStore.getState().sessions[0]?.overrideCount).toBe(2);
  });
});

describe('getActiveSession', () => {
  beforeEach(resetStore);

  test('returns the session when durationMs is 0 (indefinite)', () => {
    useBlockingStore.getState().upsertSession(
      makeSession({ packageName: 'com.example.app', durationMs: 0 }),
    );
    const active = useBlockingStore.getState().getActiveSession('com.example.app');
    expect(active).toBeDefined();
    expect(active?.packageName).toBe('com.example.app');
  });

  test('returns the session when it has not yet expired', () => {
    useBlockingStore.getState().upsertSession(
      makeSession({ startedAt: Date.now(), durationMs: 60_000 }),
    );
    expect(useBlockingStore.getState().getActiveSession('com.example.app')).toBeDefined();
  });

  test('returns undefined for an expired session', () => {
    useBlockingStore.getState().upsertSession(
      makeSession({ startedAt: Date.now() - 120_000, durationMs: 60_000 }),
    );
    expect(useBlockingStore.getState().getActiveSession('com.example.app')).toBeUndefined();
  });

  test('returns undefined when no session exists for the package', () => {
    expect(useBlockingStore.getState().getActiveSession('com.no.session')).toBeUndefined();
  });
});

describe('purgeExpiredSessions', () => {
  beforeEach(resetStore);

  test('removes expired sessions and keeps valid ones', () => {
    const expired = makeSession({ id: 'exp', startedAt: Date.now() - 120_000, durationMs: 60_000 });
    const valid   = makeSession({ id: 'val', durationMs: 0 });
    useBlockingStore.getState().upsertSession(expired);
    useBlockingStore.getState().upsertSession(valid);
    useBlockingStore.getState().purgeExpiredSessions();
    const sessions = useBlockingStore.getState().sessions;
    expect(sessions).toHaveLength(1);
    expect(sessions[0]?.id).toBe('val');
  });

  test('is a no-op when there are no expired sessions', () => {
    useBlockingStore.getState().upsertSession(makeSession({ durationMs: 0 }));
    useBlockingStore.getState().purgeExpiredSessions();
    expect(useBlockingStore.getState().sessions).toHaveLength(1);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
//  Overlay
// ─────────────────────────────────────────────────────────────────────────────

describe('overlay', () => {
  beforeEach(resetStore);

  test('showOverlay sets the payload', () => {
    const payload = makeOverlay('sess-1');
    useBlockingStore.getState().showOverlay(payload);
    expect(useBlockingStore.getState().overlay).toEqual(payload);
  });

  test('hideOverlay clears overlay and isCountingDown', () => {
    useBlockingStore.getState().showOverlay(makeOverlay('sess-1'));
    useBlockingStore.getState().setCountingDown(true);
    useBlockingStore.getState().hideOverlay();
    expect(useBlockingStore.getState().overlay).toBeNull();
    expect(useBlockingStore.getState().isCountingDown).toBe(false);
  });

  test('setCountingDown toggles the flag', () => {
    useBlockingStore.getState().setCountingDown(true);
    expect(useBlockingStore.getState().isCountingDown).toBe(true);
    useBlockingStore.getState().setCountingDown(false);
    expect(useBlockingStore.getState().isCountingDown).toBe(false);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
//  blockingSelectors
// ─────────────────────────────────────────────────────────────────────────────

describe('blockingSelectors', () => {
  beforeEach(resetStore);

  test('getBlockedApp returns the app or undefined', () => {
    useBlockingStore.getState().addBlockedApp(makeApp('com.example.app'));
    expect(blockingSelectors.getBlockedApp('com.example.app')?.packageName).toBe('com.example.app');
    expect(blockingSelectors.getBlockedApp('com.other.app')).toBeUndefined();
  });

  test('hasActiveSession returns true only when a live session exists', () => {
    expect(blockingSelectors.hasActiveSession('com.example.app')).toBe(false);
    useBlockingStore.getState().upsertSession(makeSession({ durationMs: 0 }));
    expect(blockingSelectors.hasActiveSession('com.example.app')).toBe(true);
  });

  test('isWhitelisted mirrors the store method', () => {
    useBlockingStore.getState().addToWhitelist('com.example.app', 'user');
    expect(blockingSelectors.isWhitelisted('com.example.app')).toBe(true);
    expect(blockingSelectors.isWhitelisted('com.other.app')).toBe(false);
  });

  test('getUserWhitelist excludes system-reason entries', () => {
    useBlockingStore.getState().addToWhitelist('com.app.user',   'user');
    useBlockingStore.getState().addToWhitelist('com.app.system', 'system');
    const userList = blockingSelectors.getUserWhitelist();
    expect(userList).toHaveLength(1);
    expect(userList[0]?.packageName).toBe('com.app.user');
  });
});
