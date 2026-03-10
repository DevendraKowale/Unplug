/**
 * screenTimeService.ts
 *
 * Platform-aware service for per-app screen-time data.
 *
 * ┌─ Android ──────────────────────────────────────────────────────────────────┐
 * │  Delegates to ScreenTimeModule.kt which uses UsageStatsManager.           │
 * │                                                                            │
 * │  Required permission: android.permission.PACKAGE_USAGE_STATS              │
 * │  This is a "protected" permission – it CANNOT be granted at runtime via   │
 * │  ActivityCompat.requestPermissions(). The user must enable it manually:   │
 * │    Settings → Apps → Special app access → Usage access → <Your App>       │
 * │                                                                            │
 * │  Typical flow in your UI:                                                  │
 * │    1. await ScreenTimeService.hasUsagePermission()  → false               │
 * │    2. await ScreenTimeService.openUsageSettings()   → opens Settings       │
 * │    3. user grants access, navigates back                                   │
 * │    4. await ScreenTimeService.getUsageForPeriod('today') → real data       │
 * └────────────────────────────────────────────────────────────────────────────┘
 *
 * ┌─ iOS ───────────────────────────────────────────────────────────────────────┐
 * │  Apple's ScreenTime API (FamilyControls / DeviceActivity) does NOT expose  │
 * │  raw per-app time numbers to third-party apps. Data is surface-only via a  │
 * │  system-rendered DeviceActivityReport extension.                           │
 * │                                                                            │
 * │  Until the FamilyControls entitlement is approved and the DeviceActivity   │
 * │  extension is wired up, FORCE_MOCK stays true and this service returns     │
 * │  realistic mock data so the UI can be built and demoed end-to-end.         │
 * │                                                                            │
 * │  Integration guide: modules/screen-time/ios/ScreenTimeModule.swift         │
 * │  When ready: set FORCE_MOCK = false below.                                 │
 * └────────────────────────────────────────────────────────────────────────────┘
 */

import { Platform } from 'react-native';
import ScreenTimeNativeModule from '../../modules/screen-time';
import type { RawUsageRecord } from '../../modules/screen-time';

// ─── Public types ──────────────────────────────────────────────────────────────

export type AppCategory =
  | 'social'
  | 'entertainment'
  | 'productivity'
  | 'other';

/** Alias matches the native module's UsagePeriod for easy cross-imports. */
export type Period = 'today' | 'week' | 'month';
export type UsagePeriod = Period;  // convenience alias

/** Fully-enriched record returned by every public method on this service. */
export interface AppUsageRecord {
  appName:     string;
  packageName: string;
  totalTimeMs: number;
  openCount:   number;
  category:    AppCategory;
}

// ─── Mock flag ────────────────────────────────────────────────────────────────

/**
 * Always true on iOS: Apple's FamilyControls entitlement + DeviceActivity
 * extension are required for real data and are not yet integrated.
 *
 * On Android this is false in all builds — real UsageStatsManager data is
 * returned once the user grants Usage Access permission.
 *
 * Flip to `true` on Android during emulator / CI development where the
 * PACKAGE_USAGE_STATS app-op cannot be granted.
 */
const FORCE_MOCK: boolean = Platform.OS === 'ios';

// ─── Category inference ───────────────────────────────────────────────────────
//
// Prefix-based matching is used throughout to avoid false positives from
// substring matches. e.g. "com.instagram" covers:
//   com.instagram.android, com.instagram.direct, com.instagram.barcelona
// …without also matching hypothetical "com.someapp.instagram_clone".

const SOCIAL_PREFIXES: readonly string[] = [
  'com.instagram',
  'com.facebook',
  'com.twitter',
  'com.x.android',             // X (formerly Twitter) new package
  'com.zhiliaoapp.musically',  // TikTok global
  'com.ss.android.ugc',        // TikTok CN variant
  'com.snapchat',
  'com.whatsapp',
  'net.whatsapp',
  'com.reddit',
  'com.linkedin',
  'com.pinterest',
  'com.tumblr',
  'com.discord',
  'org.telegram',
  'com.telegram',
  'org.thoughtcrime.securesms', // Signal
  'com.viber',
  'com.tinder',
  'com.bumble',
  'com.hinge',
  'com.bereal',
  'com.vkontakte',
  'jp.naver.line',
  'com.kakao',
  'app.bsky',                  // Bluesky
  'com.threads',               // Threads (Meta)
  'com.mastodon',
];

const ENTERTAINMENT_PREFIXES: readonly string[] = [
  'com.google.android.youtube',
  'com.netflix',
  'com.spotify',
  'com.amazon.avod',           // Prime Video
  'com.disney',
  'com.hbo',
  'com.apple.android.music',
  'com.pandora',
  'com.soundcloud',
  'com.twitch',
  'tv.twitch',
  'com.crunchyroll',
  'com.funimation',
  'com.peacocktv',
  'com.paramountplus',
  'tv.plex',
  'com.vudu',
  'com.tubitv',
  'com.deezer',
  'com.tidal',
  'com.audible',
  'fm.castbox',
  'com.pocketcasts',
  'com.overcast',
  'com.espn',
  'com.cbssports',
  'com.nba',
  'com.roblox',
  'com.epicgames',
  'com.pubg',
  'com.supercell',             // Clash of Clans, Brawl Stars
  'com.ea.',                   // EA Mobile games
  'com.niantic',               // Pokémon GO
  'com.king.',                 // Candy Crush, etc.
  'com.zynga',
];

const PRODUCTIVITY_PREFIXES: readonly string[] = [
  'com.google.android.apps.docs',
  'com.google.android.apps.sheets',
  'com.google.android.apps.slides',
  'com.google.android.calendar',
  'com.google.android.apps.tasks',
  'com.google.android.keep',
  'com.google.android.gm',
  'com.microsoft.office',
  'com.microsoft.word',
  'com.microsoft.excel',
  'com.microsoft.powerpoint',
  'com.microsoft.onenote',
  'com.microsoft.teams',
  'com.microsoft.outlook',
  'com.microsoft.todo',
  'com.slack',
  'com.notion',
  'com.todoist',
  'com.any.do',
  'com.evernote',
  'com.clickup',
  'com.asana',
  'com.trello',
  'com.atlassian',
  'com.zoom',
  'us.zoom',
  'com.webex',
  'com.docusign',
  'com.adobe.reader',
  'com.adobe.acrobat',
  'com.grammarly',
  'com.duolingo',
  'com.google.android.apps.translate',
  'com.figma',
  'com.linear',
  'com.ankidroid',
];

/**
 * Infers category from a package name using prefix matching.
 * Prefix matching is stricter than substring matching and prevents
 * unrelated packages from being misclassified.
 */
function inferCategory(packageName: string): AppCategory {
  const pkg = packageName.toLowerCase();
  if (SOCIAL_PREFIXES.some((p) => pkg.startsWith(p)))        return 'social';
  if (ENTERTAINMENT_PREFIXES.some((p) => pkg.startsWith(p))) return 'entertainment';
  if (PRODUCTIVITY_PREFIXES.some((p) => pkg.startsWith(p)))  return 'productivity';
  return 'other';
}

// ─── iOS mock data ────────────────────────────────────────────────────────────
//
// Baseline is a realistic daily average for each app.
// Period multipliers scale that up, with a discount for lighter-usage days
// (weekends, vacations, sick days) so monthly figures aren't just daily × 30.

const HOUR = 3_600_000;
const MIN  = 60_000;

interface MockSpec {
  appName:     string;
  packageName: string; // used for category inference — must be a real bundle ID
  todayMs:     number; // avg foreground time on an active day
  todayOpens:  number; // avg open count on an active day
}

/**
 * Representative iOS app set.
 * Bundle IDs match App Store / iOS conventions so inferCategory() classifies
 * them correctly when FORCE_MOCK is turned off.
 */
const MOCK_SPECS: MockSpec[] = [
  { appName: 'Instagram',   packageName: 'com.burbn.instagram',        todayMs: 1.8 * HOUR, todayOpens: 24 },
  { appName: 'YouTube',     packageName: 'com.google.ios.youtube',     todayMs: 1.4 * HOUR, todayOpens:  9 },
  { appName: 'TikTok',      packageName: 'com.zhiliaoapp.musically',   todayMs: 1.1 * HOUR, todayOpens: 18 },
  { appName: 'Safari',      packageName: 'com.apple.mobilesafari',     todayMs: 52  * MIN,  todayOpens: 31 },
  { appName: 'Messages',    packageName: 'com.apple.MobileSMS',        todayMs: 41  * MIN,  todayOpens: 47 },
  { appName: 'Spotify',     packageName: 'com.spotify.client',         todayMs: 38  * MIN,  todayOpens:  6 },
  { appName: 'Reddit',      packageName: 'com.reddit.Reddit',          todayMs: 33  * MIN,  todayOpens: 12 },
  { appName: 'Snapchat',    packageName: 'com.snapchat.Snapchat',      todayMs: 27  * MIN,  todayOpens: 21 },
  { appName: 'Discord',     packageName: 'com.hammerandchisel.discord', todayMs: 24  * MIN, todayOpens:  8 },
  { appName: 'Gmail',       packageName: 'com.google.Gmail',           todayMs: 22  * MIN,  todayOpens: 19 },
  { appName: 'Slack',       packageName: 'com.tinyspeck.chatlyio',     todayMs: 19  * MIN,  todayOpens: 28 },
  { appName: 'Notion',      packageName: 'notion.id',                  todayMs: 17  * MIN,  todayOpens:  8 },
  { appName: 'Netflix',     packageName: 'com.netflix.Netflix',        todayMs: 14  * MIN,  todayOpens:  3 },
  { appName: 'WhatsApp',    packageName: 'net.whatsapp.WhatsApp',      todayMs: 11  * MIN,  todayOpens: 22 },
  { appName: 'Twitter / X', packageName: 'com.atebits.Tweetie2',       todayMs:  9  * MIN,  todayOpens: 14 },
  { appName: 'LinkedIn',    packageName: 'com.linkedin.LinkedIn',      todayMs:  7  * MIN,  todayOpens:  5 },
  { appName: 'Duolingo',    packageName: 'com.duolingo.duolingo',      todayMs:  6  * MIN,  todayOpens:  2 },
  { appName: 'Podcasts',    packageName: 'com.apple.podcasts',         todayMs: 28  * MIN,  todayOpens:  4 },
];

// Accounts for lighter-usage days across the period window.
const PERIOD_MULTIPLIER: Record<Period, number> = {
  today: 1,
  week:  6.2,   // ~1 light day/week
  month: 25.5,  // vacations, sick days, etc.
};

/**
 * Builds mock records for a given period.
 * ±15 % jitter per-app makes numbers feel organic across period changes.
 */
function buildMockRecords(period: Period): AppUsageRecord[] {
  const scale = PERIOD_MULTIPLIER[period];
  return MOCK_SPECS.map((spec): AppUsageRecord => {
    const jitter = 0.85 + Math.random() * 0.30;  // 0.85 – 1.15
    return {
      appName:     spec.appName,
      packageName: spec.packageName,
      category:    inferCategory(spec.packageName),
      totalTimeMs: Math.round(spec.todayMs    * scale * jitter),
      openCount:   Math.round(spec.todayOpens * scale * jitter),
    };
  }).sort((a, b) => b.totalTimeMs - a.totalTimeMs);
}

// ─── Service ──────────────────────────────────────────────────────────────────

/**
 * Returns true if the app has the Usage Access app-op (Android only).
 * Always false on iOS in the stub implementation.
 */
async function hasUsagePermission(): Promise<boolean> {
  if (FORCE_MOCK) return true;
  return ScreenTimeNativeModule.hasUsagePermission();
}

/**
 * Opens the system screen that allows the user to grant Usage Access (Android)
 * or, once implemented, triggers FamilyControls authorization (iOS).
 */
async function openUsageSettings(): Promise<void> {
  if (FORCE_MOCK) return;
  return ScreenTimeNativeModule.openUsageSettings();
}

/**
 * Fetches per-app usage data for the requested period.
 *
 * Android  → calls UsageStatsManager via the native module.
 *            Throws SecurityException if usage-access has not been granted.
 * iOS      → returns realistic mock data (FORCE_MOCK = true).
 *
 * @param period  'today' | 'week' | 'month'
 * @returns       AppUsageRecord[] sorted by totalTimeMs descending.
 */
async function getUsageForPeriod(period: Period): Promise<AppUsageRecord[]> {
  if (FORCE_MOCK) {
    return buildMockRecords(period);
  }

  const raw: RawUsageRecord[] = await ScreenTimeNativeModule.getUsageForPeriod(period);

  return raw
    .map((r): AppUsageRecord => ({
      appName:     r.appName,
      packageName: r.packageName,
      totalTimeMs: r.totalTimeMs,
      openCount:   r.openCount,
      category:    inferCategory(r.packageName),
    }))
    .sort((a, b) => b.totalTimeMs - a.totalTimeMs);
}

// ─── Convenience formatters ────────────────────────────────────────────────────

/**
 * Converts totalTimeMs to a human-readable string.
 * e.g.  5_400_000  →  "1h 30m"
 *       90_000     →  "1m 30s"
 *       0          →  "0m"
 */
function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const hours        = Math.floor(totalSeconds / 3600);
  const minutes      = Math.floor((totalSeconds % 3600) / 60);
  const seconds      = totalSeconds % 60;

  if (hours > 0)    return `${hours}h ${minutes}m`;
  if (minutes > 0)  return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
  return `${seconds}s`;
}

/**
 * Aggregates a record array into a total-by-category breakdown.
 */
function aggregateByCategory(
  records: AppUsageRecord[]
): Record<AppCategory, number> {
  return records.reduce(
    (acc, r) => {
      acc[r.category] = (acc[r.category] ?? 0) + r.totalTimeMs;
      return acc;
    },
    { social: 0, entertainment: 0, productivity: 0, other: 0 } as Record<
      AppCategory,
      number
    >
  );
}

// ─── Public API ────────────────────────────────────────────────────────────────

export const ScreenTimeService = {
  hasUsagePermission,
  openUsageSettings,
  getUsageForPeriod,
  formatDuration,
  aggregateByCategory,
  inferCategory,
} as const;
