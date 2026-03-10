/**
 * BarChart — animated vertical bar chart, pure RN + Reanimated.
 *
 * Each bar grows from 0 → target height via withTiming when `animTrigger`
 * changes (typically the period tab switching).  Bars exceeding the daily
 * goal are coloured amber; the highlighted bar (today / current hour) is
 * saturated primary; past bars are muted.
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
import type { BarPoint } from '../usePeriodData';
import { colors, spacing, fontSize, fontWeight, borderRadius } from '../../../theme';

// ─────────────────────────────────────────────────────────────────────────────
//  Constants
// ─────────────────────────────────────────────────────────────────────────────

const MAX_BAR_HEIGHT = 120;
const BAR_ANIM_MS   = 500;
const STAGGER_MS    = 30;

// ─────────────────────────────────────────────────────────────────────────────
//  Helpers
// ─────────────────────────────────────────────────────────────────────────────

function msToLabel(ms: number): string {
  const mins = Math.round(ms / 60_000);
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h${m}m`;
}

// Y-axis gridline values (4 evenly spaced lines)
function gridlines(maxMs: number): number[] {
  if (maxMs === 0) return [0];
  const step = maxMs / 4;
  return [0, 1, 2, 3, 4].map((i) => step * i);
}

// ─────────────────────────────────────────────────────────────────────────────
//  Single animated bar
// ─────────────────────────────────────────────────────────────────────────────

interface BarProps {
  point:       BarPoint;
  maxMs:       number;
  index:       number;
  animTrigger: number;
}

function Bar({ point, maxMs, index, animTrigger }: BarProps) {
  const height = useSharedValue(0);

  const targetHeight =
    maxMs > 0 ? Math.max((point.ms / maxMs) * MAX_BAR_HEIGHT, point.ms > 0 ? 3 : 0) : 0;

  useEffect(() => {
    height.value = 0;
    height.value = withDelay(
      index * STAGGER_MS,
      withTiming(targetHeight, {
        duration: BAR_ANIM_MS,
        easing:   Easing.out(Easing.quad),
      }),
    );
  }, [animTrigger, targetHeight]);

  const barStyle = useAnimatedStyle(() => ({
    height: height.value,
  }));

  const barColor =
    point.highlighted          ? colors.primary[500] :
    point.ms === 0             ? colors.neutral[100] :
    colors.primary[200];

  return (
    <View style={styles.barColumn}>
      {/* Value label above bar (only for highlighted or tallest-visible) */}
      {point.highlighted && point.ms > 0 && (
        <Text style={styles.barValueLabel}>{msToLabel(point.ms)}</Text>
      )}
      <View style={styles.barTrack}>
        <Animated.View
          style={[
            styles.barFill,
            barStyle,
            { backgroundColor: barColor },
          ]}
        />
      </View>
      {point.label ? (
        <Text style={[styles.barAxisLabel, point.highlighted && styles.barAxisLabelActive]}>
          {point.label}
        </Text>
      ) : (
        <View style={styles.axisLabelPlaceholder} />
      )}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Chart
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  bars:        BarPoint[];
  animTrigger: number;  // increment to re-trigger bar animations
  title?:      string;
}

export default function BarChart({ bars, animTrigger, title }: Props) {
  const maxMs = Math.max(...bars.map((b) => b.ms), 1);
  const grid  = gridlines(maxMs);

  return (
    <View style={styles.root}>
      {title && <Text style={styles.title}>{title}</Text>}

      <View style={styles.chart}>
        {/* Y-axis labels + gridlines */}
        <View style={styles.yAxis} pointerEvents="none">
          {[...grid].reverse().map((ms, i) => (
            <View key={i} style={styles.gridRow}>
              <Text style={styles.yLabel}>{ms > 0 ? msToLabel(ms) : ''}</Text>
              <View style={styles.gridLine} />
            </View>
          ))}
        </View>

        {/* Bars */}
        <View style={styles.barsArea}>
          {bars.map((point, i) => (
            <Bar
              key={`${point.label}-${i}`}
              point={point}
              maxMs={maxMs}
              index={i}
              animTrigger={animTrigger}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Styles
// ─────────────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    marginBottom: spacing[2],
  },
  title: {
    fontSize:     fontSize.xs,
    fontWeight:   fontWeight.semibold,
    color:        colors.text.tertiary,
    textTransform:'uppercase',
    letterSpacing: 0.8,
    marginBottom: spacing[3],
  },
  chart: {
    flexDirection: 'row',
    alignItems:    'flex-end',
    height:        MAX_BAR_HEIGHT + 40, // bar height + label space
  },

  // Y-axis
  yAxis: {
    width:         32,
    height:        MAX_BAR_HEIGHT + spacing[5],
    justifyContent:'space-between',
    alignItems:    'flex-end',
    paddingRight:  spacing[2],
    paddingTop:    spacing[5], // room for value labels
  },
  gridRow: {
    flexDirection: 'row',
    alignItems:    'center',
    width:         '100%',
  },
  yLabel: {
    fontSize:  fontSize.xs,
    color:     colors.text.tertiary,
    textAlign: 'right',
    width:     28,
  },
  gridLine: {
    // rendered via barsArea background
  },

  // Bars
  barsArea: {
    flex:           1,
    flexDirection:  'row',
    alignItems:     'flex-end',
    justifyContent: 'space-around',
    borderLeftWidth: 1,
    borderBottomWidth: 1,
    borderColor:    colors.borderLight,
    paddingTop:     spacing[5], // room for value label
  },
  barColumn: {
    flex:           1,
    alignItems:     'center',
    justifyContent: 'flex-end',
  },
  barValueLabel: {
    fontSize:     fontSize.xs,
    fontWeight:   fontWeight.bold,
    color:        colors.primary[600],
    marginBottom: spacing[1],
    position:     'absolute',
    bottom:       '100%',
  },
  barTrack: {
    width:          '60%',
    height:         MAX_BAR_HEIGHT,
    justifyContent: 'flex-end',
  },
  barFill: {
    width:                  '100%',
    borderTopLeftRadius:    borderRadius.sm,
    borderTopRightRadius:   borderRadius.sm,
  },
  barAxisLabel: {
    marginTop: spacing[1.5],
    fontSize:  fontSize.xs,
    color:     colors.text.tertiary,
    textAlign: 'center',
  },
  barAxisLabelActive: {
    color:      colors.primary[500],
    fontWeight: fontWeight.semibold,
  },
  axisLabelPlaceholder: {
    height: fontSize.xs + spacing[1.5],
  },
});
