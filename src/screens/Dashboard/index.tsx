/**
 * Dashboard — Home tab screen.
 *
 * Sections:
 *  1. Circular progress ring  — today's screen time vs daily goal (Reanimated)
 *  2. Most used today         — horizontal scroll of top apps
 *  3. Current streak card     — flame + streak count
 *  4. Active challenge card   — progress bar (renders only when a challenge exists)
 *  5. Start Focus Session CTA — opens FocusSessionSheet bottom sheet
 *
 * Data refreshes every 60 seconds via a setInterval that calls
 * ScreenTimeService.getUsageForPeriod('today').
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
  RefreshControl,
  Platform,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  FadeInDown,
  Easing,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';

import { ScreenTimeService, AppUsageRecord } from '../../services/screenTimeService';
import { useUserStore } from '../../store/userStore';
import { useChallengeStore } from '../../store/challengeStore';
import { useFocusSession } from '../../hooks/useFocusSession';
import FocusSessionSheet, { FocusSessionSheetHandle } from '../../components/FocusSessionSheet';
import { TabParamList } from '../../navigation/types';
import {
  colors, spacing, fontSize, fontWeight, borderRadius, shadows,
} from '../../theme';

// ─────────────────────────────────────────────────────────────────────────────
//  Types
// ─────────────────────────────────────────────────────────────────────────────

type Props = BottomTabScreenProps<TabParamList, 'Home'>;

// ─────────────────────────────────────────────────────────────────────────────
//  Constants
// ─────────────────────────────────────────────────────────────────────────────

const REFRESH_INTERVAL_MS = 60_000;
const RING_SIZE            = 200;
const RING_BORDER          = 16;
const RING_HALF            = RING_SIZE / 2;

// ─────────────────────────────────────────────────────────────────────────────
//  Circular progress ring (two-semicircle, Reanimated animated)
// ─────────────────────────────────────────────────────────────────────────────

function ScreenTimeRing({
  usedMs,
  goalMs,
}: {
  usedMs: number;
  goalMs: number;
}) {
  const progress = goalMs > 0 ? Math.min(usedMs / goalMs, 1) : 0;
  const pct      = Math.round(progress * 100);

  const rightRot = useSharedValue(0);
  const leftRot  = useSharedValue(0);

  useEffect(() => {
    const p = Math.max(0, Math.min(1, progress));
    rightRot.value = withTiming(Math.min(p * 360, 180), {
      duration: 900,
      easing:   Easing.out(Easing.quad),
    });
    leftRot.value = withTiming(Math.max((p - 0.5) * 360, 0), {
      duration: 900,
      easing:   Easing.out(Easing.quad),
    });
  }, [progress]);

  const rightStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rightRot.value}deg` }],
  }));
  const leftStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${leftRot.value}deg` }],
  }));

  // ── Colour shifts to orange / red as user approaches/exceeds goal ──────────
  const ringColor =
    progress >= 1   ? colors.error   :
    progress >= 0.8 ? colors.warning :
    colors.primary[400];

  const usedH   = Math.floor(usedMs / 3_600_000);
  const usedMin = Math.floor((usedMs % 3_600_000) / 60_000);
  const goalH   = Math.floor(goalMs  / 3_600_000);
  const goalMin = Math.floor((goalMs  % 3_600_000) / 60_000);

  const usedLabel = usedH  > 0 ? `${usedH}h ${usedMin}m` : `${usedMin}m`;
  const goalLabel = goalH  > 0 ? `${goalH}h ${goalMin}m` : `${goalMin}m`;

  return (
    <View style={ring.wrapper}>
      {/* Background circle */}
      <View style={ring.bg} />

      {/* Right fill */}
      <View style={ring.clipRight}>
        <Animated.View
          style={[ring.half, ring.halfRight, rightStyle, { backgroundColor: ringColor }]}
        />
      </View>

      {/* Left fill */}
      <View style={ring.clipLeft}>
        <Animated.View
          style={[ring.half, ring.halfLeft, leftStyle, { backgroundColor: ringColor }]}
        />
      </View>

      {/* Donut hole */}
      <View style={ring.inner} />

      {/* Center label */}
      <View style={ring.center}>
        <Text style={ring.pct}>{pct}%</Text>
        <Text style={ring.used}>{usedLabel}</Text>
        <Text style={ring.goal}>of {goalLabel} goal</Text>
      </View>
    </View>
  );
}

const ring = StyleSheet.create({
  wrapper: {
    width:          RING_SIZE,
    height:         RING_SIZE,
    alignSelf:      'center',
    alignItems:     'center',
    justifyContent: 'center',
  },
  bg: {
    position:        'absolute',
    width:           RING_SIZE,
    height:          RING_SIZE,
    borderRadius:    RING_HALF,
    backgroundColor: colors.primary[100],
  },
  clipRight: {
    position:   'absolute',
    width:      RING_SIZE,
    height:     RING_SIZE,
    overflow:   'hidden',
    left:       RING_HALF,
  },
  clipLeft: {
    position:   'absolute',
    width:      RING_SIZE,
    height:     RING_SIZE,
    overflow:   'hidden',
    right:      RING_HALF,
  },
  half: {
    position:     'absolute',
    width:        RING_SIZE,
    height:       RING_SIZE,
    borderRadius: RING_HALF,
  },
  halfRight: { left: -RING_HALF },
  halfLeft:  { left:  0 },
  inner: {
    position:        'absolute',
    width:           RING_SIZE - RING_BORDER * 2,
    height:          RING_SIZE - RING_BORDER * 2,
    borderRadius:    (RING_SIZE - RING_BORDER * 2) / 2,
    backgroundColor: colors.background,
  },
  center: {
    position:       'absolute',
    alignItems:     'center',
    justifyContent: 'center',
  },
  pct: {
    fontSize:   fontSize['3xl'],
    fontWeight: fontWeight.black,
    color:      colors.primary[600],
    lineHeight: fontSize['3xl'] * 1.1,
  },
  used: {
    fontSize:   fontSize.base,
    fontWeight: fontWeight.bold,
    color:      colors.text.primary,
    marginTop:  spacing[0.5],
  },
  goal: {
    fontSize:  fontSize.xs,
    color:     colors.text.tertiary,
    marginTop: spacing[0.5],
  },
});

// ─────────────────────────────────────────────────────────────────────────────
//  Most-used app row
// ─────────────────────────────────────────────────────────────────────────────

const CATEGORY_EMOJI: Record<string, string> = {
  social:        '💬',
  entertainment: '🎬',
  productivity:  '💼',
  other:         '📱',
};

function AppCard({
  record,
  maxMs,
}: {
  record: AppUsageRecord;
  maxMs:  number;
}) {
  const pct  = maxMs > 0 ? Math.min(record.totalTimeMs / maxMs, 1) : 0;
  const mins = Math.floor(record.totalTimeMs / 60_000);
  const h    = Math.floor(mins / 60);
  const m    = mins % 60;
  const label = h > 0 ? `${h}h ${m}m` : `${m}m`;

  return (
    <View style={app.card}>
      {/* Icon placeholder (emoji category icon) */}
      <View style={app.iconWrap}>
        <Text style={app.icon}>{CATEGORY_EMOJI[record.category] ?? '📱'}</Text>
      </View>
      <Text style={app.name} numberOfLines={1}>{record.appName}</Text>
      <Text style={app.time}>{label}</Text>
      {/* Mini progress bar */}
      <View style={app.track}>
        <View style={[app.fill, { width: `${Math.round(pct * 100)}%` }]} />
      </View>
    </View>
  );
}

const app = StyleSheet.create({
  card: {
    width:           110,
    backgroundColor: colors.surface,
    borderRadius:    borderRadius.xl,
    padding:         spacing[3],
    marginRight:     spacing[3],
    alignItems:      'center',
    ...shadows.xs,
  },
  iconWrap: {
    width:           48,
    height:          48,
    borderRadius:    borderRadius.lg,
    backgroundColor: colors.primary[50],
    alignItems:      'center',
    justifyContent:  'center',
    marginBottom:    spacing[2],
  },
  icon: { fontSize: 24 },
  name: {
    fontSize:     fontSize.xs,
    fontWeight:   fontWeight.semibold,
    color:        colors.text.primary,
    marginBottom: spacing[1],
    textAlign:    'center',
  },
  time: {
    fontSize:     fontSize.sm,
    fontWeight:   fontWeight.bold,
    color:        colors.primary[500],
    marginBottom: spacing[2],
  },
  track: {
    width:           '100%',
    height:          4,
    backgroundColor: colors.neutral[100],
    borderRadius:    borderRadius.full,
    overflow:        'hidden',
  },
  fill: {
    height:          '100%',
    backgroundColor: colors.primary[400],
    borderRadius:    borderRadius.full,
  },
});

// ─────────────────────────────────────────────────────────────────────────────
//  Main screen
// ─────────────────────────────────────────────────────────────────────────────

export default function Dashboard({ navigation }: Props) {
  const insets      = useSafeAreaInsets();
  const { width }   = useWindowDimensions();

  // ── Store data ─────────────────────────────────────────────────────────────
  const displayName  = useUserStore((s) => s.displayName);
  const dailyGoal    = useUserStore((s) => s.dailyGoal);
  const streak       = useUserStore((s) => s.streak);
  const getActiveChallenges = useChallengeStore((s) => s.getActiveChallenges);
  const { isActive: sessionActive } = useFocusSession();

  // ── Screen time data ───────────────────────────────────────────────────────
  const [usageData,   setUsageData]   = useState<AppUsageRecord[]>([]);
  const [refreshing,  setRefreshing]  = useState(false);

  const loadUsage = useCallback(async () => {
    try {
      const data = await ScreenTimeService.getUsageForPeriod('today');
      // Sort by totalTimeMs desc, take top 8
      setUsageData(
        [...data]
          .sort((a, b) => b.totalTimeMs - a.totalTimeMs)
          .slice(0, 8),
      );
    } catch (e) {
      // Silently fall back to whatever was last loaded
    }
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadUsage();
    setRefreshing(false);
  }, [loadUsage]);

  // Initial load + 60-second refresh
  useEffect(() => {
    loadUsage();
    const interval = setInterval(loadUsage, REFRESH_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [loadUsage]);

  // ── Derived ────────────────────────────────────────────────────────────────
  const totalUsedMs = useMemo(
    () => usageData.reduce((acc, r) => acc + r.totalTimeMs, 0),
    [usageData],
  );
  const goalMs = dailyGoal.maxScreenTimeMinutes * 60_000;

  const maxAppMs = usageData[0]?.totalTimeMs ?? 1;

  const activeChallenges = useMemo(
    () => getActiveChallenges(),
    // re-derive whenever the store changes by depending on the function ref
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [getActiveChallenges],
  );
  const topChallenge = activeChallenges[0] ?? null;

  // ── Bottom sheet ref ───────────────────────────────────────────────────────
  const sheetRef = useRef<FocusSessionSheetHandle>(null);

  const handleStartFocus = useCallback(() => {
    sheetRef.current?.expand();
  }, []);

  const handleSessionStarted = useCallback(() => {
    // @ts-ignore — RootStack param access from a tab screen
    navigation.navigate('ActiveSession');
  }, [navigation]);

  // ── Greeting ───────────────────────────────────────────────────────────────
  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  const name = displayName.trim() || 'there';

  // ─────────────────────────────────────────────────────────────────────────
  //  Render
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary[500]}
          />
        }
      >
        {/* ── Header ──────────────────────────────────────────────────── */}
        <Animated.View entering={FadeInDown.duration(350)} style={styles.header}>
          <View>
            <Text style={styles.greeting}>{greeting}, {name} 👋</Text>
            <Text style={styles.date}>
              {new Date().toLocaleDateString('en-US', {
                weekday: 'long',
                month:   'long',
                day:     'numeric',
              })}
            </Text>
          </View>
          {sessionActive && (
            <TouchableOpacity
              style={styles.sessionPill}
              onPress={() => {
                // @ts-ignore
                navigation.navigate('ActiveSession');
              }}
            >
              <View style={styles.sessionDot} />
              <Text style={styles.sessionPillText}>Focusing</Text>
            </TouchableOpacity>
          )}
        </Animated.View>

        {/* ── Screen time ring ────────────────────────────────────────── */}
        <Animated.View
          entering={FadeInDown.delay(60).duration(350)}
          style={styles.card}
        >
          <Text style={styles.cardLabel}>Today's screen time</Text>
          <ScreenTimeRing usedMs={totalUsedMs} goalMs={goalMs} />
          <Text style={styles.ringHint}>
            {goalMs > 0 && totalUsedMs < goalMs
              ? `${Math.round((goalMs - totalUsedMs) / 60_000)} min left before goal`
              : totalUsedMs >= goalMs
                ? '⚠️ Daily goal reached'
                : 'No goal set'}
          </Text>
        </Animated.View>

        {/* ── Most used today ─────────────────────────────────────────── */}
        {usageData.length > 0 && (
          <Animated.View entering={FadeInDown.delay(120).duration(350)}>
            <Text style={styles.sectionTitle}>Most used today</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.appScroll}
            >
              {usageData.map((r) => (
                <AppCard key={r.packageName} record={r} maxMs={maxAppMs} />
              ))}
            </ScrollView>
          </Animated.View>
        )}

        {/* ── Streak + challenge row ───────────────────────────────────── */}
        <Animated.View
          entering={FadeInDown.delay(180).duration(350)}
          style={styles.cardRow}
        >
          {/* Streak card */}
          <View style={[styles.card, styles.cardHalf]}>
            <Text style={styles.cardLabel}>Current streak</Text>
            <View style={styles.streakRow}>
              <Text style={styles.flameEmoji}>🔥</Text>
              <Text style={styles.streakCount}>{streak.current}</Text>
            </View>
            <Text style={styles.streakUnit}>
              {streak.current === 1 ? 'day' : 'days'}
            </Text>
            {streak.longest > 0 && (
              <Text style={styles.streakBest}>
                Best: {streak.longest} {streak.longest === 1 ? 'day' : 'days'}
              </Text>
            )}
          </View>

          {/* Active challenge card */}
          {topChallenge ? (
            <View style={[styles.card, styles.cardHalf]}>
              <Text style={styles.cardLabel}>Active challenge</Text>
              <Text style={styles.challengeTitle} numberOfLines={2}>
                {topChallenge.title}
              </Text>
              <View style={styles.challengeProgressTrack}>
                <View
                  style={[
                    styles.challengeProgressFill,
                    {
                      width: `${Math.round(
                        Math.min(topChallenge.progress / topChallenge.target, 1) * 100,
                      )}%`,
                    },
                  ]}
                />
              </View>
              <Text style={styles.challengeProgress}>
                {topChallenge.progress} / {topChallenge.target} {topChallenge.unit}
              </Text>
              <Text style={styles.challengeXp}>+{topChallenge.xpReward} XP</Text>
            </View>
          ) : (
            <View style={[styles.card, styles.cardHalf, styles.emptyChallenge]}>
              <Text style={styles.emptyChallengeIcon}>🏅</Text>
              <Text style={styles.emptyChallengeText}>
                No active challenge
              </Text>
              <Text style={styles.emptyChallengeHint}>
                Visit Stats to add one
              </Text>
            </View>
          )}
        </Animated.View>

        {/* ── Start Focus CTA ─────────────────────────────────────────── */}
        <Animated.View entering={FadeInDown.delay(240).duration(350)}>
          <TouchableOpacity
            activeOpacity={0.85}
            style={[styles.ctaBtn, sessionActive && styles.ctaBtnActive]}
            onPress={sessionActive
              // @ts-ignore
              ? () => navigation.navigate('ActiveSession')
              : handleStartFocus
            }
          >
            <Text style={styles.ctaIcon}>{sessionActive ? '⏱' : '🧘'}</Text>
            <View style={styles.ctaText}>
              <Text style={styles.ctaTitle}>
                {sessionActive ? 'Session in progress' : 'Start Focus Session'}
              </Text>
              <Text style={styles.ctaSubtitle}>
                {sessionActive ? 'Tap to open timer' : 'Block distractions, earn XP'}
              </Text>
            </View>
            <Text style={styles.ctaArrow}>›</Text>
          </TouchableOpacity>
        </Animated.View>

        {/* Bottom padding */}
        <View style={{ height: spacing[6] }} />
      </ScrollView>

      {/* ── Focus Session Sheet ────────────────────────────────────────── */}
      <FocusSessionSheet
        ref={sheetRef}
        onSessionStarted={handleSessionStarted}
      />
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Styles
// ─────────────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex:            1,
    backgroundColor: colors.background,
  },
  scroll: {
    paddingHorizontal: spacing[5],
    paddingTop:        spacing[4],
    gap:               spacing[4],
  },

  // ── Header ──
  header: {
    flexDirection:  'row',
    alignItems:     'center',
    justifyContent: 'space-between',
    marginBottom:   spacing[2],
  },
  greeting: {
    fontSize:   fontSize.xl,
    fontWeight: fontWeight.bold,
    color:      colors.text.primary,
  },
  date: {
    fontSize:  fontSize.sm,
    color:     colors.text.tertiary,
    marginTop: spacing[0.5],
  },
  sessionPill: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               spacing[1.5],
    backgroundColor:   colors.primary[500],
    paddingHorizontal: spacing[3],
    paddingVertical:   spacing[1.5],
    borderRadius:      borderRadius.full,
  },
  sessionDot: {
    width:           8,
    height:          8,
    borderRadius:    4,
    backgroundColor: colors.white,
  },
  sessionPillText: {
    fontSize:   fontSize.sm,
    fontWeight: fontWeight.semibold,
    color:      colors.white,
  },

  // ── Cards ──
  card: {
    backgroundColor: colors.surface,
    borderRadius:    borderRadius.xl,
    padding:         spacing[5],
    ...shadows.sm,
  },
  cardRow: {
    flexDirection: 'row',
    gap:           spacing[3],
  },
  cardHalf: {
    flex: 1,
  },
  cardLabel: {
    fontSize:     fontSize.xs,
    fontWeight:   fontWeight.semibold,
    color:        colors.text.tertiary,
    textTransform:'uppercase',
    letterSpacing: 0.8,
    marginBottom: spacing[4],
  },
  ringHint: {
    marginTop: spacing[4],
    fontSize:  fontSize.sm,
    color:     colors.text.secondary,
    textAlign: 'center',
  },

  // ── Section title ──
  sectionTitle: {
    fontSize:     fontSize.base,
    fontWeight:   fontWeight.semibold,
    color:        colors.text.primary,
    marginBottom: spacing[3],
  },
  appScroll: {
    paddingRight: spacing[5],
  },

  // ── Streak ──
  streakRow: {
    flexDirection: 'row',
    alignItems:    'flex-end',
    gap:           spacing[1],
  },
  flameEmoji: {
    fontSize:    36,
    lineHeight:  44,
  },
  streakCount: {
    fontSize:   fontSize['4xl'],
    fontWeight: fontWeight.black,
    color:      colors.primary[500],
    lineHeight: 48,
  },
  streakUnit: {
    fontSize:  fontSize.sm,
    color:     colors.text.secondary,
    marginTop: spacing[1],
  },
  streakBest: {
    fontSize:  fontSize.xs,
    color:     colors.text.tertiary,
    marginTop: spacing[2],
  },

  // ── Challenge ──
  challengeTitle: {
    fontSize:     fontSize.base,
    fontWeight:   fontWeight.semibold,
    color:        colors.text.primary,
    marginBottom: spacing[3],
    lineHeight:   fontSize.base * 1.4,
  },
  challengeProgressTrack: {
    height:          6,
    backgroundColor: colors.primary[100],
    borderRadius:    borderRadius.full,
    overflow:        'hidden',
    marginBottom:    spacing[1.5],
  },
  challengeProgressFill: {
    height:          '100%',
    backgroundColor: colors.primary[400],
    borderRadius:    borderRadius.full,
  },
  challengeProgress: {
    fontSize:  fontSize.xs,
    color:     colors.text.secondary,
    marginTop: spacing[1],
  },
  challengeXp: {
    fontSize:   fontSize.xs,
    fontWeight: fontWeight.semibold,
    color:      colors.primary[500],
    marginTop:  spacing[1],
  },
  emptyChallenge: {
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.7,
  },
  emptyChallengeIcon: { fontSize: 28, marginBottom: spacing[2] },
  emptyChallengeText: {
    fontSize:   fontSize.sm,
    fontWeight: fontWeight.semibold,
    color:      colors.text.secondary,
    textAlign:  'center',
  },
  emptyChallengeHint: {
    fontSize:  fontSize.xs,
    color:     colors.text.tertiary,
    marginTop: spacing[1],
    textAlign: 'center',
  },

  // ── Focus CTA ──
  ctaBtn: {
    flexDirection:   'row',
    alignItems:      'center',
    backgroundColor: colors.primary[500],
    borderRadius:    borderRadius.xl,
    padding:         spacing[5],
    gap:             spacing[4],
    ...shadows.md,
  },
  ctaBtnActive: {
    backgroundColor: colors.primary[700],
  },
  ctaIcon: {
    fontSize: 28,
  },
  ctaText: {
    flex: 1,
  },
  ctaTitle: {
    fontSize:   fontSize.md,
    fontWeight: fontWeight.bold,
    color:      colors.white,
  },
  ctaSubtitle: {
    fontSize:  fontSize.sm,
    color:     colors.primary[200],
    marginTop: spacing[0.5],
  },
  ctaArrow: {
    fontSize:   fontSize['2xl'],
    color:      colors.primary[200],
    fontWeight: fontWeight.light,
  },
});
