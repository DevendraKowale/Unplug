/**
 * CategoryBreakdown
 *
 * Renders a horizontal segmented bar showing the proportion of screen time
 * spent in each category, followed by a 2×2 grid of legend cards.
 *
 * All segment widths animate with withTiming when `animTrigger` changes.
 */

import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  Easing,
} from 'react-native-reanimated';
import type { CategoryTotals } from '../usePeriodData';
import { colors, spacing, fontSize, fontWeight, borderRadius } from '../../../theme';

// ─────────────────────────────────────────────────────────────────────────────
//  Category meta
// ─────────────────────────────────────────────────────────────────────────────

export const CATEGORY_META = {
  social:        { label: 'Social',        emoji: '💬', color: '#5B8DEF' },
  entertainment: { label: 'Entertainment', emoji: '🎬', color: '#E67E5A' },
  productivity:  { label: 'Productivity',  emoji: '💼', color: '#52B788' },
  other:         { label: 'Other',         emoji: '📱', color: '#A8A89E' },
} as const;

type Category = keyof typeof CATEGORY_META;
const CATEGORIES = Object.keys(CATEGORY_META) as Category[];

// ─────────────────────────────────────────────────────────────────────────────
//  Helpers
// ─────────────────────────────────────────────────────────────────────────────

function msToShort(ms: number): string {
  const mins = Math.round(ms / 60_000);
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Animated segment
// ─────────────────────────────────────────────────────────────────────────────

interface SegmentProps {
  pct:         number;  // 0–100
  color:       string;
  index:       number;
  animTrigger: number;
  isFirst:     boolean;
  isLast:      boolean;
}

function Segment({ pct, color, index, animTrigger, isFirst, isLast }: SegmentProps) {
  const width = useSharedValue(0);

  useEffect(() => {
    width.value = 0;
    width.value = withDelay(
      index * 80,
      withTiming(pct, { duration: 600, easing: Easing.out(Easing.quad) }),
    );
  }, [animTrigger, pct]);

  const style = useAnimatedStyle(() => ({ width: `${width.value}%` }));

  return (
    <Animated.View
      style={[
        styles.segment,
        style,
        { backgroundColor: color },
        isFirst && styles.segmentFirst,
        isLast  && styles.segmentLast,
      ]}
    />
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Legend card
// ─────────────────────────────────────────────────────────────────────────────

interface LegendCardProps {
  category:   Category;
  ms:         number;
  pct:        number;
}

function LegendCard({ category, ms, pct }: LegendCardProps) {
  const meta = CATEGORY_META[category];
  return (
    <View style={styles.legendCard}>
      <View style={[styles.legendDot, { backgroundColor: meta.color }]} />
      <View style={styles.legendInfo}>
        <Text style={styles.legendLabel}>
          {meta.emoji} {meta.label}
        </Text>
        <Text style={styles.legendTime}>{msToShort(ms)}</Text>
      </View>
      <Text style={[styles.legendPct, { color: meta.color }]}>
        {Math.round(pct)}%
      </Text>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Main component
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  totals:      CategoryTotals;
  animTrigger: number;
}

export default function CategoryBreakdown({ totals, animTrigger }: Props) {
  const grandTotal = CATEGORIES.reduce((s, c) => s + totals[c], 0);
  if (grandTotal === 0) return null;

  const pcts = CATEGORIES.map((c) => (totals[c] / grandTotal) * 100);

  // Only show segments with at least 1% of total
  const visible = CATEGORIES.filter((_, i) => pcts[i] >= 1);
  const visibleFirst = visible[0];
  const visibleLast  = visible[visible.length - 1];

  return (
    <View>
      <Text style={styles.sectionLabel}>Category breakdown</Text>

      {/* Segmented bar */}
      <View style={styles.bar}>
        {CATEGORIES.map((cat, i) =>
          pcts[i] < 1 ? null : (
            <Segment
              key={cat}
              pct={pcts[i]}
              color={CATEGORY_META[cat].color}
              index={i}
              animTrigger={animTrigger}
              isFirst={cat === visibleFirst}
              isLast={cat === visibleLast}
            />
          ),
        )}
      </View>

      {/* Legend grid */}
      <View style={styles.grid}>
        {CATEGORIES.map((cat, i) => (
          <LegendCard
            key={cat}
            category={cat}
            ms={totals[cat]}
            pct={pcts[i]}
          />
        ))}
      </View>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Styles
// ─────────────────────────────────────────────────────────────────────────────

const BAR_HEIGHT = 12;

const styles = StyleSheet.create({
  sectionLabel: {
    fontSize:     fontSize.xs,
    fontWeight:   fontWeight.semibold,
    color:        colors.text.tertiary,
    textTransform:'uppercase',
    letterSpacing: 0.8,
    marginBottom: spacing[3],
  },

  // Segmented bar
  bar: {
    flexDirection:  'row',
    height:         BAR_HEIGHT,
    borderRadius:   borderRadius.full,
    overflow:       'hidden',
    backgroundColor: colors.neutral[100],
    marginBottom:   spacing[4],
  },
  segment: {
    height: '100%',
  },
  segmentFirst: {
    borderTopLeftRadius:    borderRadius.full,
    borderBottomLeftRadius: borderRadius.full,
  },
  segmentLast: {
    borderTopRightRadius:    borderRadius.full,
    borderBottomRightRadius: borderRadius.full,
  },

  // Legend grid (2 columns)
  grid: {
    flexDirection: 'row',
    flexWrap:      'wrap',
    gap:           spacing[2],
  },
  legendCard: {
    flexDirection:   'row',
    alignItems:      'center',
    width:           '48%',
    backgroundColor: colors.surface,
    borderRadius:    borderRadius.lg,
    padding:         spacing[3],
    gap:             spacing[2],
  },
  legendDot: {
    width:        10,
    height:       10,
    borderRadius: 5,
    flexShrink:   0,
  },
  legendInfo: {
    flex: 1,
  },
  legendLabel: {
    fontSize:   fontSize.xs,
    fontWeight: fontWeight.medium,
    color:      colors.text.secondary,
  },
  legendTime: {
    fontSize:   fontSize.sm,
    fontWeight: fontWeight.bold,
    color:      colors.text.primary,
    marginTop:  spacing[0.5],
  },
  legendPct: {
    fontSize:   fontSize.sm,
    fontWeight: fontWeight.bold,
    flexShrink: 0,
  },
});
