/**
 * Stats Screen
 *
 * Three-tab layout (Today / This Week / This Month) with:
 *  • Animated sliding underline tab indicator
 *  • Cross-fade + slide content transition between tabs (Reanimated)
 *  • Per-period: summary card, bar chart, category breakdown, top-5 apps,
 *    and pickups stat
 *
 * All chart animations re-trigger on every tab switch so bars always
 * grow from zero rather than staying static between visits.
 */

import React, {
  useCallback,
  useRef,
  useState,
} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { SkeletonCard, SkeletonText } from '../../components/Skeleton';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  runOnJS,
  FadeInDown,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Period } from '../../services/screenTimeService';
import { usePeriodData } from './usePeriodData';
import BarChart from './components/BarChart';
import CategoryBreakdown from './components/CategoryBreakdown';
import TopApps from './components/TopApps';
import { colors, spacing, fontSize, fontWeight, borderRadius, shadows } from '../../theme';

// ─────────────────────────────────────────────────────────────────────────────
//  Tab config
// ─────────────────────────────────────────────────────────────────────────────

const TABS: { label: string; period: Period }[] = [
  { label: 'Today',      period: 'today' },
  { label: 'This Week',  period: 'week'  },
  { label: 'This Month', period: 'month' },
];

// ─────────────────────────────────────────────────────────────────────────────
//  Helpers
// ─────────────────────────────────────────────────────────────────────────────

function msToDisplay(ms: number): string {
  const mins = Math.round(ms / 60_000);
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

function trendLabel(period: Period): string {
  if (period === 'today') return 'vs yesterday';
  if (period === 'week')  return 'vs last week';
  return 'vs last month';
}

// ─────────────────────────────────────────────────────────────────────────────
//  Summary card
// ─────────────────────────────────────────────────────────────────────────────

interface SummaryProps {
  totalMs:    number;
  trendPct:   number;
  period:     Period;
  pickups:    number;
}

function SummaryCard({ totalMs, trendPct, period, pickups }: SummaryProps) {
  const improved = trendPct <= 0;
  const absValue = Math.abs(trendPct).toFixed(0);
  const arrow    = improved ? '↓' : '↑';
  const trendColor = improved ? colors.success : colors.error;

  return (
    <View style={summary.card}>
      {/* Total */}
      <View style={summary.totalBlock}>
        <Text style={summary.totalValue}>{msToDisplay(totalMs)}</Text>
        <Text style={summary.totalLabel}>total screen time</Text>
      </View>

      {/* Divider */}
      <View style={summary.divider} />

      {/* Trend + pickups */}
      <View style={summary.statsRow}>
        <View style={summary.statItem}>
          <View style={[summary.trendBadge, { backgroundColor: improved ? '#E8F8F0' : '#FEF0EE' }]}>
            <Text style={[summary.trendText, { color: trendColor }]}>
              {arrow} {absValue}%
            </Text>
          </View>
          <Text style={summary.statLabel}>{trendLabel(period)}</Text>
        </View>

        <View style={summary.statItem}>
          <Text style={summary.pickupValue}>📱 {pickups}</Text>
          <Text style={summary.statLabel}>pickups</Text>
        </View>
      </View>
    </View>
  );
}

const summary = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius:    borderRadius.xl,
    padding:         spacing[5],
    ...shadows.sm,
  },
  totalBlock: {
    alignItems:   'center',
    marginBottom: spacing[4],
  },
  totalValue: {
    fontSize:   fontSize['4xl'],
    fontWeight: fontWeight.black,
    color:      colors.primary[600],
    lineHeight: fontSize['4xl'] * 1.1,
  },
  totalLabel: {
    fontSize:  fontSize.sm,
    color:     colors.text.tertiary,
    marginTop: spacing[1],
  },
  divider: {
    height:          1,
    backgroundColor: colors.borderLight,
    marginBottom:    spacing[4],
  },
  statsRow: {
    flexDirection:  'row',
    justifyContent: 'space-around',
    alignItems:     'center',
  },
  statItem: {
    alignItems: 'center',
    gap:        spacing[1.5],
  },
  trendBadge: {
    paddingHorizontal: spacing[3],
    paddingVertical:   spacing[1.5],
    borderRadius:      borderRadius.full,
  },
  trendText: {
    fontSize:   fontSize.base,
    fontWeight: fontWeight.bold,
  },
  pickupValue: {
    fontSize:   fontSize.xl,
    fontWeight: fontWeight.bold,
    color:      colors.text.primary,
  },
  statLabel: {
    fontSize:  fontSize.xs,
    color:     colors.text.tertiary,
  },
});

// ─────────────────────────────────────────────────────────────────────────────
//  Per-period content panel (fetches own data)
// ─────────────────────────────────────────────────────────────────────────────

interface PanelProps {
  period:      Period;
  animTrigger: number;
}

function PeriodPanel({ period, animTrigger }: PanelProps) {
  const data = usePeriodData(period);

  if (data.isLoading) {
    return (
      <View style={panel.skeletonWrap}>
        {/* Summary card */}
        <SkeletonCard height={130} />
        {/* Bar chart */}
        <SkeletonCard height={200} />
        {/* Category breakdown */}
        <SkeletonCard height={160} />
        {/* Top apps */}
        <SkeletonCard height={180} />
      </View>
    );
  }

  const barTitle =
    period === 'today' ? 'Hourly usage' :
    period === 'week'  ? 'Daily usage this week' :
    'Weekly usage this month';

  return (
    <Animated.View entering={FadeInDown.duration(300).springify()} style={panel.root}>
      <SummaryCard
        totalMs={data.totalMs}
        trendPct={data.trendPct}
        period={period}
        pickups={data.pickups}
      />

      <View style={panel.card}>
        <BarChart
          bars={data.bars}
          animTrigger={animTrigger}
          title={barTitle}
        />
      </View>

      <View style={panel.card}>
        <CategoryBreakdown
          totals={data.categories}
          animTrigger={animTrigger}
        />
      </View>

      <View style={panel.card}>
        <TopApps apps={data.apps} />
      </View>

      <View style={{ height: spacing[6] }} />
    </Animated.View>
  );
}

const panel = StyleSheet.create({
  root: {
    gap: spacing[4],
  },
  skeletonWrap: {
    gap: spacing[4],
    paddingTop: spacing[2],
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius:    borderRadius.xl,
    padding:         spacing[5],
    ...shadows.sm,
  },
});


// ─────────────────────────────────────────────────────────────────────────────
//  Content transition wrapper
// ─────────────────────────────────────────────────────────────────────────────

/**
 * ContentTransition
 *
 * Accepts a render-prop child so it fully controls when the displayed
 * content swaps.  Sequence on tab change:
 *   1. Fade out old content (120 ms)
 *   2. Set `displayedIndex` → React renders new content off-screen
 *   3. Slide in from direction of tab change + fade in (250 ms)
 *
 * This guarantees old content fades away before new content appears,
 * rather than both being visible simultaneously.
 */
interface ContentTransitionProps {
  activeIndex: number;
  children:    (index: number, animTrigger: number) => React.ReactNode;
}

function ContentTransition({ activeIndex, children }: ContentTransitionProps) {
  const opacity        = useSharedValue(1);
  const translateX     = useSharedValue(0);
  const prevIndex      = useRef(activeIndex);
  const triggerCounter = useRef(0);

  // `displayedIndex` is what's actually rendered — lags behind `activeIndex`
  // by one animation cycle so the swap happens at the invisible moment.
  const [displayedIndex, setDisplayedIndex] = useState(activeIndex);
  const [animTrigger,    setAnimTrigger]    = useState(0);

  React.useEffect(() => {
    if (prevIndex.current === activeIndex) return;
    const direction = activeIndex > prevIndex.current ? 1 : -1;
    prevIndex.current = activeIndex;

    // Step 1: fade out
    opacity.value = withTiming(0, { duration: 120 }, (done) => {
      if (!done) return;
      // Step 2: swap content + reset slide position
      triggerCounter.current += 1;
      runOnJS(setDisplayedIndex)(activeIndex);
      runOnJS(setAnimTrigger)(triggerCounter.current);
      translateX.value = direction * 28;
      // Step 3: fade + slide in
      opacity.value    = withTiming(1, { duration: 240 });
      translateX.value = withSpring(0, { damping: 22, stiffness: 300 });
    });
  }, [activeIndex]);

  const animStyle = useAnimatedStyle(() => ({
    opacity:   opacity.value,
    transform: [{ translateX: translateX.value }],
  }));

  return (
    <Animated.View style={animStyle}>
      {children(displayedIndex, animTrigger)}
    </Animated.View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Root screen
// ─────────────────────────────────────────────────────────────────────────────

export default function StatsScreen() {
  const insets = useSafeAreaInsets();
  const [activeIndex, setActiveIndex] = useState(0);

  const indicatorX = useSharedValue(0);
  const tabXs      = useRef<number[]>([]);
  const tabWidths  = useRef<number[]>([]);

  const handleSelectTab = useCallback((i: number) => {
    if (i === activeIndex) return;
    indicatorX.value = withSpring(tabXs.current[i] ?? 0, {
      damping: 20, stiffness: 260,
    });
    setActiveIndex(i);
  }, [activeIndex, indicatorX]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: indicatorX.value }],
    width:     tabWidths.current[activeIndex] ?? 60,
  }));

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* ── Screen header ──────────────────────────────────────────────── */}
      <View style={styles.headerRow}>
        <Text style={styles.screenTitle}>Stats</Text>
      </View>

      {/* ── Tab bar ────────────────────────────────────────────────────── */}
      <View style={styles.tabBarWrap}>
        <View style={styles.tabBarInner}>
          {TABS.map((tab, i) => {
            const isActive = i === activeIndex;
            return (
              <TouchableOpacity
                key={tab.period}
                activeOpacity={0.7}
                style={styles.tab}
                onPress={() => handleSelectTab(i)}
                accessibilityLabel={`${tab.label} statistics`}
                accessibilityRole="tab"
                accessibilityState={{ selected: i === activeIndex }}
                onLayout={(e) => {
                  tabXs.current[i]     = e.nativeEvent.layout.x + spacing[1];
                  tabWidths.current[i] = e.nativeEvent.layout.width - spacing[2];
                  if (i === activeIndex) {
                    indicatorX.value = tabXs.current[i];
                  }
                }}
              >
                <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}

          {/* Sliding underline */}
          <Animated.View style={[styles.tabIndicator, indicatorStyle]} />
        </View>
      </View>

      {/* ── Scrollable content ─────────────────────────────────────────── */}
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: insets.bottom + spacing[8] },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <ContentTransition activeIndex={activeIndex}>
          {(displayedIndex, animTrigger) => (
            <PeriodPanel
              period={TABS[displayedIndex].period}
              animTrigger={animTrigger}
            />
          )}
        </ContentTransition>
      </ScrollView>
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

  // ── Header ──
  headerRow: {
    paddingHorizontal: spacing[5],
    paddingTop:        spacing[4],
    paddingBottom:     spacing[2],
  },
  screenTitle: {
    fontSize:   fontSize['2xl'],
    fontWeight: fontWeight.bold,
    color:      colors.text.primary,
  },

  // ── Tab bar ──
  tabBarWrap: {
    paddingHorizontal: spacing[5],
    paddingBottom:     spacing[3],
  },
  tabBarInner: {
    flexDirection:   'row',
    backgroundColor: colors.surface,
    borderRadius:    borderRadius.xl,
    padding:         spacing[1],
    position:        'relative',
    ...shadows.xs,
  },
  tab: {
    flex:              1,
    alignItems:        'center',
    paddingVertical:   spacing[2.5],
  },
  tabLabel: {
    fontSize:   fontSize.sm,
    fontWeight: fontWeight.medium,
    color:      colors.text.tertiary,
  },
  tabLabelActive: {
    fontWeight: fontWeight.bold,
    color:      colors.primary[600],
  },
  tabIndicator: {
    position:        'absolute',
    bottom:          spacing[1],
    height:          3,
    borderRadius:    borderRadius.full,
    backgroundColor: colors.primary[500],
  },

  // ── Scroll ──
  scroll: {
    paddingHorizontal: spacing[5],
    paddingTop:        spacing[2],
    gap:               spacing[4],
  },
});
