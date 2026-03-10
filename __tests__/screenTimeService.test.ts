/**
 * Unit tests for ScreenTimeService
 *
 * Focuses on pure JS logic that doesn't require native modules:
 *  • Category inference (prefix matching)
 *  • Mock data shape and completeness
 *  • getUsageForPeriod returns well-formed records in mock/iOS mode
 */

import { Platform } from 'react-native';
import { ScreenTimeService, AppUsageRecord } from '../src/services/screenTimeService';

// Force mock mode for all tests (same behaviour as iOS in production)
jest.mock('react-native', () => ({
  ...jest.requireActual('react-native'),
  Platform: { OS: 'ios', select: jest.fn((spec) => spec.ios ?? spec.default) },
}));

// ─────────────────────────────────────────────────────────────────────────────
//  Category inference
// ─────────────────────────────────────────────────────────────────────────────

describe('ScreenTimeService.inferCategory (via getUsageForPeriod mock data)', () => {
  let records: AppUsageRecord[];

  beforeAll(async () => {
    records = await ScreenTimeService.getUsageForPeriod('today');
  });

  test('returns a non-empty array in mock mode', () => {
    expect(records.length).toBeGreaterThan(0);
  });

  test('every record has required fields', () => {
    for (const r of records) {
      expect(typeof r.appName).toBe('string');
      expect(r.appName.length).toBeGreaterThan(0);
      expect(typeof r.packageName).toBe('string');
      expect(typeof r.totalTimeMs).toBe('number');
      expect(r.totalTimeMs).toBeGreaterThanOrEqual(0);
      expect(typeof r.openCount).toBe('number');
      expect(['social', 'entertainment', 'productivity', 'other']).toContain(r.category);
    }
  });

  test('Instagram is classified as social', () => {
    const insta = records.find((r) => r.packageName.includes('instagram'));
    expect(insta).toBeDefined();
    expect(insta!.category).toBe('social');
  });

  test('YouTube is classified as entertainment', () => {
    const yt = records.find((r) => r.packageName.toLowerCase().includes('youtube'));
    expect(yt).toBeDefined();
    expect(yt!.category).toBe('entertainment');
  });

  test('TikTok is classified as social', () => {
    const tt = records.find((r) => r.packageName.includes('musically'));
    expect(tt).toBeDefined();
    expect(tt!.category).toBe('social');
  });

  test('unknown package falls back to other', async () => {
    // Verify via mock data that Safari (not in any category list) is classified correctly
    const safari = records.find((r) => r.appName === 'Safari');
    // Safari's bundle 'com.apple.mobilesafari' doesn't match social/entertainment/productivity
    expect(safari?.category).toBe('other');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
//  Period scaling
// ─────────────────────────────────────────────────────────────────────────────

describe('ScreenTimeService.getUsageForPeriod — period scaling', () => {
  test('week totals are larger than today totals', async () => {
    const today = await ScreenTimeService.getUsageForPeriod('today');
    const week  = await ScreenTimeService.getUsageForPeriod('week');

    const todayTotal = today.reduce((s, r) => s + r.totalTimeMs, 0);
    const weekTotal  = week.reduce(  (s, r) => s + r.totalTimeMs, 0);

    expect(weekTotal).toBeGreaterThan(todayTotal);
  });

  test('month totals are larger than week totals', async () => {
    const week  = await ScreenTimeService.getUsageForPeriod('week');
    const month = await ScreenTimeService.getUsageForPeriod('month');

    const weekTotal  = week.reduce( (s, r) => s + r.totalTimeMs, 0);
    const monthTotal = month.reduce((s, r) => s + r.totalTimeMs, 0);

    expect(monthTotal).toBeGreaterThan(weekTotal);
  });

  test('all periods return the same set of apps', async () => {
    const today = await ScreenTimeService.getUsageForPeriod('today');
    const week  = await ScreenTimeService.getUsageForPeriod('week');
    const month = await ScreenTimeService.getUsageForPeriod('month');

    const todayApps = today.map((r) => r.packageName).sort();
    const weekApps  = week.map( (r) => r.packageName).sort();
    const monthApps = month.map((r) => r.packageName).sort();

    expect(weekApps).toEqual(todayApps);
    expect(monthApps).toEqual(todayApps);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
//  Permission helpers (stubbed)
// ─────────────────────────────────────────────────────────────────────────────

describe('ScreenTimeService permission helpers', () => {
  test('hasUsagePermission resolves to a boolean', async () => {
    const result = await ScreenTimeService.hasUsagePermission();
    expect(typeof result).toBe('boolean');
  });
});
