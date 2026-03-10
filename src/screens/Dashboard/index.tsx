/**
 * Dashboard — Home tab screen.
 *
 * Polish additions:
 *  • Skeleton loading on first data fetch
 *  • Haptic feedback on Focus CTA + streak milestone display
 *  • accessibilityLabel / accessibilityRole / accessibilityHint on all interactive elements
 *  • Empty states for "Most used today" and "Active challenge"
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
  RefreshControl,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  FadeInDown,
  FadeIn,
  Easing,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';

import { ScreenTimeService, AppUsageRecord } from '../../services/screenTimeService';
import { useUserStore }       from '../../store/userStore';
import { useChallengeStore }  from '../../store/challengeStore';
import { useFocusSession }    from '../../hooks/useFocusSession';
import FocusSessionSheet, { FocusSessionSheetHandle } from '../../components/FocusSessionSheet';
import { SkeletonCard, SkeletonText } from '../../components/Skeleton';
import { TabParamList }       from '../../navigation/types';
import { tapHeavy, tapLight } from '../../utils/haptics';
import {
  colors, spacing, fontSize, fontWeight, borderRadius, shadows,
} from '../../theme';

// ─────────────────────────────────────────────────────────────────────────────
//  Types / Constants
// ─────────────────────────────────────────────────────────────────────────────

type Props = BottomTabScreenProps<TabParamList, 'Home'>;

const REFRESH_INTERVAL_MS = 60_000;
const RING_SIZE            = 200;
const RING_BORDER          = 16;
const RING_HALF            = RING_SIZE / 2;

// ─────────────────────────────────────────────────────────────────────────────
//  Circular progress ring
// ─────────────────────────────────────────────────────────────────────────────

function ScreenTimeRing({ usedMs, goalMs }: { usedMs: number; goalMs: number }) {
  const progress = goalMs > 0 ? Math.min(usedMs / goalMs, 1) : 0;
  const pct      = Math.round(progress * 100);

  const rightRot = useSharedValue(0);
  const leftRot  = useSharedValue(0);

  useEffect(() => {
    const p = Math.max(0, Math.min(1, progress));
    rightRot.value = withTiming(Math.min(p * 360, 180), {
      duration: 900, easing: Easing.out(Easing.quad),
    });
    leftRot.value = withTiming(Math.max((p - 0.5) * 360, 0), {
      duration: 900, easing: Easing.out(Easing.quad),
    });
  }, [progress]);

  const rightStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rightRot.value}deg` }],
  }));
  const leftStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${leftRot.value}deg` }],
  }));

  const ringColor =
    progress >= 1   ? colors.error   :
    progress >= 0.8 ? colors.warning :
    colors.primary[400];

  const usedH   = Math.floor(usedMs / 3_600_000);
  const usedMin = Math.floor((usedMs % 3_600_000) / 60_000);
  const goalH   = Math.floor(goalMs  / 3_600_000);
  const goalMin = Math.floor((goalMs  % 3_600_000) / 60_000);
  const usedLabel = usedH > 0 ? `${usedH}h ${usedMin}m` : `${usedMin}m`;
  const goalLabel = goalH > 0 ? `${goalH}h ${goalMin}m` : `${goalMin}m`;

  return (
    <View
      style={ring.wrapper}
      accessible
      accessibilityLabel={`Screen time: ${usedLabel} used of ${goalLabel} daily goal, ${pct} percent`}
      accessibilityRole="progressbar"
    >
      <View style={ring.bg} />
      <View style={ring.clipRight}>
        <Animated.View style={[ring.half, ring.halfRight, rightStyle, { backgroundColor: ringColor }]} />
      </View>
      <View style={ring.clipLeft}>
        <Animated.View style={[ring.half, ring.halfLeft, leftStyle, { backgroundColor: ringColor }]} />
      </View>
      <View style={ring.inner} />
      <View style={ring.center}>
        <Text style={ring.pct}>{pct}%</Text>
        <Text style={ring.used}>{usedLabel}</Text>
        <Text style={ring.goal}>of {goalLabel} goal</Text>
      </View>
    </View>
  );
}

const ring = StyleSheet.create({
  wrapper: { width: RING_SIZE, height: RING_SIZE, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  bg:      { position: 'absolute', width: RING_SIZE, height: RING_SIZE, borderRadius: RING_HALF, backgroundColor: colors.primary[100] },
  clipRight: { position: 'absolute', width: RING_SIZE, height: RING_SIZE, overflow: 'hidden', left: RING_HALF },
  clipLeft:  { position: 'absolute', width: RING_SIZE, height: RING_SIZE, overflow: 'hidden', right: RING_HALF },
  half:      { position: 'absolute', width: RING_SIZE, height: RING_SIZE, borderRadius: RING_HALF },
  halfRight: { left: -RING_HALF },
  halfLeft:  { left: 0 },
  inner:  { position: 'absolute', width: RING_SIZE - RING_BORDER * 2, height: RING_SIZE - RING_BORDER * 2, borderRadius: (RING_SIZE - RING_BORDER * 2) / 2, backgroundColor: colors.background },
  center: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  pct:    { fontSize: fontSize['3xl'], fontWeight: fontWeight.black, color: colors.primary[600], lineHeight: fontSize['3xl'] * 1.1 },
  used:   { fontSize: fontSize.base, fontWeight: fontWeight.bold, color: colors.text.primary, marginTop: spacing[0.5] },
  goal:   { fontSize: fontSize.xs, color: colors.text.tertiary, marginTop: spacing[0.5] },
});

// ─────────────────────────────────────────────────────────────────────────────
//  App card
// ─────────────────────────────────────────────────────────────────────────────

const CATEGORY_EMOJI: Record<string, string> = {
  social: '💬', entertainment: '🎬', productivity: '💼', other: '📱',
};

function AppCard({ record, maxMs }: { record: AppUsageRecord; maxMs: number }) {
  const pct   = maxMs > 0 ? Math.min(record.totalTimeMs / maxMs, 1) : 0;
  const mins  = Math.floor(record.totalTimeMs / 60_000);
  const h     = Math.floor(mins / 60);
  const m     = mins % 60;
  const label = h > 0 ? `${h}h ${m}m` : `${m}m`;

  return (
    <View
      style={app.card}
      accessible
      accessibilityLabel={`${record.appName}: ${label} used today`}
    >
      <View style={app.iconWrap}>
        <Text style={app.icon}>{CATEGORY_EMOJI[record.category] ?? '📱'}</Text>
      </View>
      <Text style={app.name} numberOfLines={1}>{record.appName}</Text>
      <Text style={app.time}>{label}</Text>
      <View style={app.track}>
        <View style={[app.fill, { width: `${Math.round(pct * 100)}%` as any }]} />
      </View>
    </View>
  );
}

const app = StyleSheet.create({
  card:    { width: 110, backgroundColor: colors.surface, borderRadius: borderRadius.xl, padding: spacing[3], marginRight: spacing[3], alignItems: 'center', ...shadows.xs },
  iconWrap:{ width: 48, height: 48, borderRadius: borderRadius.lg, backgroundColor: colors.primary[50], alignItems: 'center', justifyContent: 'center', marginBottom: spacing[2] },
  icon:    { fontSize: 24 },
  name:    { fontSize: fontSize.xs, fontWeight: fontWeight.semibold, color: colors.text.primary, marginBottom: spacing[1], textAlign: 'center' },
  time:    { fontSize: fontSize.sm, fontWeight: fontWeight.bold, color: colors.primary[500], marginBottom: spacing[2] },
  track:   { width: '100%', height: 4, backgroundColor: colors.neutral[100], borderRadius: borderRadius.full, overflow: 'hidden' },
  fill:    { height: '100%', backgroundColor: colors.primary[400], borderRadius: borderRadius.full },
});

// ─────────────────────────────────────────────────────────────────────────────
//  Skeleton
// ─────────────────────────────────────────────────────────────────────────────

function DashboardSkeleton() {
  return (
    <Animated.View entering={FadeIn.duration(200)} style={sk.wrap}>
      <SkeletonText lines={2} style={{ marginBottom: spacing[6] }} />
      <SkeletonCard height={280} style={{ marginBottom: spacing[4] }} />
      <SkeletonText lines={1} style={{ marginBottom: spacing[3] }} />
      <View style={sk.row}>
        {[0, 1, 2].map((i) => (
          <SkeletonCard key={i} height={120} style={{ flex: 1, marginRight: i < 2 ? spacing[3] : 0 }} />
        ))}
      </View>
      <View style={[sk.row, { marginTop: spacing[4] }]}>
        <SkeletonCard height={140} style={{ flex: 1, marginRight: spacing[3] }} />
        <SkeletonCard height={140} style={{ flex: 1 }} />
      </View>
      <SkeletonCard height={72} style={{ marginTop: spacing[4] }} />
    </Animated.View>
  );
}

const sk = StyleSheet.create({
  wrap: { paddingHorizontal: spacing[5], paddingTop: spacing[4], gap: spacing[2] },
  row:  { flexDirection: 'row' },
});

// ─────────────────────────────────────────────────────────────────────────────
//  Main screen
// ─────────────────────────────────────────────────────────────────────────────

export default function Dashboard({ navigation }: Props) {
  const insets = useSafeAreaInsets();

  const displayName         = useUserStore((s) => s.displayName);
  const dailyGoal           = useUserStore((s) => s.dailyGoal);
  const streak              = useUserStore((s) => s.streak);
  const getActiveChallenges = useChallengeStore((s) => s.getActiveChallenges);
  const { isActive: sessionActive } = useFocusSession();

  const [usageData,  setUsageData]  = useState<AppUsageRecord[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [isLoading,  setIsLoading]  = useState(true);

  const loadUsage = useCallback(async () => {
    try {
      const data = await ScreenTimeService.getUsageForPeriod('today');
      setUsageData(
        [...data].sort((a, b) => b.totalTimeMs - a.totalTimeMs).slice(0, 8),
      );
    } catch {
      // Fall back silently
    } finally {
      setIsLoading(false);
    }
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadUsage();
    setRefreshing(false);
  }, [loadUsage]);

  useEffect(() => {
    loadUsage();
    const interval = setInterval(loadUsage, REFRESH_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [loadUsage]);

  const totalUsedMs = useMemo(
    () => usageData.reduce((acc, r) => acc + r.totalTimeMs, 0),
    [usageData],
  );
  const goalMs   = dailyGoal.maxScreenTimeMinutes * 60_000;
  const maxAppMs = usageData[0]?.totalTimeMs ?? 1;

  const activeChallenges = useMemo(
    () => getActiveChallenges(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [getActiveChallenges],
  );
  const topChallenge = activeChallenges[0] ?? null;

  const sheetRef = useRef<FocusSessionSheetHandle>(null);

  const handleStartFocus = useCallback(() => {
    tapHeavy();
    sheetRef.current?.expand();
  }, []);

  const handleSessionStarted = useCallback(() => {
    tapHeavy();
    // @ts-ignore — RootStack param access from a tab screen
    navigation.navigate('ActiveSession');
  }, [navigation]);

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  const name = displayName.trim() || 'there';

  if (isLoading) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <DashboardSkeleton />
      </View>
    );
  }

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
        {/* ── Header ────────────────────────────────────────────────── */}
        <Animated.View entering={FadeInDown.duration(350)} style={styles.header}>
          <View>
            <Text style={styles.greeting} accessibilityRole="header">
              {greeting}, {name} 👋
            </Text>
            <Text style={styles.date}>
              {new Date().toLocaleDateString('en-US', {
                weekday: 'long', month: 'long', day: 'numeric',
              })}
            </Text>
          </View>
          {sessionActive && (
            <TouchableOpacity
              style={styles.sessionPill}
              onPress={() => {
                tapLight();
                // @ts-ignore
                navigation.navigate('ActiveSession');
              }}
              accessibilityLabel="Focus session in progress. Tap to open timer."
              accessibilityRole="button"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <View style={styles.sessionDot} />
              <Text style={styles.sessionPillText}>Focusing</Text>
            </TouchableOpacity>
          )}
        </Animated.View>

        {/* ── Screen time ring ──────────────────────────────────────── */}
        <Animated.View entering={FadeInDown.delay(60).duration(350)} style={styles.card}>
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

        {/* ── Most used today ───────────────────────────────────────── */}
        {usageData.length > 0 ? (
          <Animated.View entering={FadeInDown.delay(120).duration(350)}>
            <Text style={styles.sectionTitle}>Most used today</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.appScroll}
              accessibilityLabel="Most used apps today"
            >
              {usageData.map((r) => (
                <AppCard key={r.packageName} record={r} maxMs={maxAppMs} />
              ))}
            </ScrollView>
          </Animated.View>
        ) : (
          <Animated.View entering={FadeInDown.delay(120).duration(350)} style={[styles.card, styles.emptyState]}>
            <Text style={styles.emptyStateEmoji}>📊</Text>
            <Text style={styles.emptyStateTitle}>No usage data yet</Text>
            <Text style={styles.emptyStateHint}>
              Stats appear once you grant screen-time access or after a few minutes of use.
            </Text>
          </Animated.View>
        )}

        {/* ── Streak + challenge row ────────────────────────────────── */}
        <Animated.View entering={FadeInDown.delay(180).duration(350)} style={styles.cardRow}>
          <View
            style={[styles.card, styles.cardHalf]}
            accessible
            accessibilityLabel={`Current streak: ${streak.current} day${streak.current !== 1 ? 's' : ''}. Best ever: ${streak.longest} day${streak.longest !== 1 ? 's' : ''}.`}
          >
            <Text style={styles.cardLabel}>Current streak</Text>
            <View style={styles.streakRow}>
              <Text style={styles.flameEmoji}>🔥</Text>
              <Text style={styles.streakCount}>{streak.current}</Text>
            </View>
            <Text style={styles.streakUnit}>{streak.current === 1 ? 'day' : 'days'}</Text>
            {streak.longest > 0 && (
              <Text style={styles.streakBest}>Best: {streak.longest} {streak.longest === 1 ? 'day' : 'days'}</Text>
            )}
          </View>

          {topChallenge ? (
            <View
              style={[styles.card, styles.cardHalf]}
              accessible
              accessibilityLabel={`Active challenge: ${topChallenge.title}. ${topChallenge.progress} of ${topChallenge.target} ${topChallenge.unit} complete.`}
            >
              <Text style={styles.cardLabel}>Active challenge</Text>
              <Text style={styles.challengeTitle} numberOfLines={2}>{topChallenge.title}</Text>
              <View style={styles.challengeProgressTrack}>
                <View
                  style={[
                    styles.challengeProgressFill,
                    { width: `${Math.round(Math.min(topChallenge.progress / topChallenge.target, 1) * 100)}%` as any },
                  ]}
                />
              </View>
              <Text style={styles.challengeProgress}>{topChallenge.progress} / {topChallenge.target} {topChallenge.unit}</Text>
              <Text style={styles.challengeXp}>+{topChallenge.xpReward} XP</Text>
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.card, styles.cardHalf, styles.emptyChallenge]}
              activeOpacity={0.7}
              onPress={() => {
                tapLight();
                // Navigate to Challenges tab
                navigation.navigate('Challenges' as any);
              }}
              accessibilityLabel="No active challenge. Tap to browse the challenge library."
              accessibilityRole="button"
            >
              <Text style={styles.emptyChallengeIcon}>🏅</Text>
              <Text style={styles.emptyChallengeText}>No challenge yet</Text>
              <Text style={styles.emptyChallengeHint}>Tap to start one</Text>
            </TouchableOpacity>
          )}
        </Animated.View>

        {/* ── Start Focus CTA ───────────────────────────────────────── */}
        <Animated.View entering={FadeInDown.delay(240).duration(350)}>
          <TouchableOpacity
            activeOpacity={0.85}
            style={[styles.ctaBtn, sessionActive && styles.ctaBtnActive]}
            onPress={sessionActive
              ? () => { tapLight(); (navigation as any).navigate('ActiveSession'); }
              : handleStartFocus
            }
            accessibilityLabel={
              sessionActive
                ? 'Focus session in progress. Tap to open timer.'
                : 'Start a focus session. Block distracting apps and earn XP.'
            }
            accessibilityRole="button"
            accessibilityHint={sessionActive ? undefined : 'Opens session configuration sheet'}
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

        <View style={{ height: spacing[6] }} />
      </ScrollView>

      <FocusSessionSheet ref={sheetRef} onSessionStarted={handleSessionStarted} />
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Styles
// ─────────────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root:   { flex: 1, backgroundColor: colors.background },
  scroll: { paddingHorizontal: spacing[5], paddingTop: spacing[4], gap: spacing[4] },

  header:          { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing[2] },
  greeting:        { fontSize: fontSize.xl, fontWeight: fontWeight.bold, color: colors.text.primary },
  date:            { fontSize: fontSize.sm, color: colors.text.tertiary, marginTop: spacing[0.5] },
  sessionPill:     { flexDirection: 'row', alignItems: 'center', gap: spacing[1.5], backgroundColor: colors.primary[500], paddingHorizontal: spacing[3], paddingVertical: spacing[1.5], borderRadius: borderRadius.full, minHeight: 44 },
  sessionDot:      { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.white },
  sessionPillText: { fontSize: fontSize.sm, fontWeight: fontWeight.semibold, color: colors.white },

  card:      { backgroundColor: colors.surface, borderRadius: borderRadius.xl, padding: spacing[5], ...shadows.sm },
  cardRow:   { flexDirection: 'row', gap: spacing[3] },
  cardHalf:  { flex: 1 },
  cardLabel: { fontSize: fontSize.xs, fontWeight: fontWeight.semibold, color: colors.text.tertiary, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: spacing[4] },
  ringHint:  { marginTop: spacing[4], fontSize: fontSize.sm, color: colors.text.secondary, textAlign: 'center' },

  sectionTitle: { fontSize: fontSize.base, fontWeight: fontWeight.semibold, color: colors.text.primary, marginBottom: spacing[3] },
  appScroll:    { paddingRight: spacing[5] },

  streakRow:  { flexDirection: 'row', alignItems: 'flex-end', gap: spacing[1] },
  flameEmoji: { fontSize: 36, lineHeight: 44 },
  streakCount:{ fontSize: fontSize['4xl'], fontWeight: fontWeight.black, color: colors.primary[500], lineHeight: 48 },
  streakUnit: { fontSize: fontSize.sm, color: colors.text.secondary, marginTop: spacing[1] },
  streakBest: { fontSize: fontSize.xs, color: colors.text.tertiary, marginTop: spacing[2] },

  challengeTitle:         { fontSize: fontSize.base, fontWeight: fontWeight.semibold, color: colors.text.primary, marginBottom: spacing[3], lineHeight: fontSize.base * 1.4 },
  challengeProgressTrack: { height: 6, backgroundColor: colors.primary[100], borderRadius: borderRadius.full, overflow: 'hidden', marginBottom: spacing[1.5] },
  challengeProgressFill:  { height: '100%', backgroundColor: colors.primary[400], borderRadius: borderRadius.full },
  challengeProgress:      { fontSize: fontSize.xs, color: colors.text.secondary, marginTop: spacing[1] },
  challengeXp:            { fontSize: fontSize.xs, fontWeight: fontWeight.semibold, color: colors.primary[500], marginTop: spacing[1] },

  emptyChallenge:     { alignItems: 'center', justifyContent: 'center', minHeight: 100 },
  emptyChallengeIcon: { fontSize: 28, marginBottom: spacing[2] },
  emptyChallengeText: { fontSize: fontSize.sm, fontWeight: fontWeight.semibold, color: colors.text.secondary, textAlign: 'center' },
  emptyChallengeHint: { fontSize: fontSize.xs, color: colors.primary[500], marginTop: spacing[1], textAlign: 'center', fontWeight: fontWeight.medium },

  emptyState:      { alignItems: 'center', gap: spacing[2] },
  emptyStateEmoji: { fontSize: 36 },
  emptyStateTitle: { fontSize: fontSize.base, fontWeight: fontWeight.semibold, color: colors.text.secondary },
  emptyStateHint:  { fontSize: fontSize.sm, color: colors.text.tertiary, textAlign: 'center', lineHeight: fontSize.sm * 1.5 },

  ctaBtn:      { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primary[500], borderRadius: borderRadius.xl, padding: spacing[5], gap: spacing[4], ...shadows.md, minHeight: 72 },
  ctaBtnActive:{ backgroundColor: colors.primary[700] },
  ctaIcon:     { fontSize: 28 },
  ctaText:     { flex: 1 },
  ctaTitle:    { fontSize: fontSize.md, fontWeight: fontWeight.bold, color: colors.white },
  ctaSubtitle: { fontSize: fontSize.sm, color: colors.primary[200], marginTop: spacing[0.5] },
  ctaArrow:    { fontSize: fontSize['2xl'], color: colors.primary[200], fontWeight: fontWeight.light },
});
