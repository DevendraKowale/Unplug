/**
 * Skeleton.tsx
 *
 * Shimmer placeholder for loading states.
 * Uses a looping opacity pulse (no external gradient library required).
 *
 * Usage:
 *   <Skeleton width={200} height={20} borderRadius={8} />
 *   <Skeleton width="100%" height={120} style={{ marginBottom: 12 }} />
 */

import React, { useEffect } from 'react';
import { StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  cancelAnimation,
} from 'react-native-reanimated';

import { colors, borderRadius as radii } from '../theme';

interface SkeletonProps {
  width?:        number | `${number}%` | 'auto';
  height:        number;
  borderRadius?: number;
  style?:        ViewStyle;
}

export default function Skeleton({
  width     = '100%',
  height,
  borderRadius = radii.md,
  style,
}: SkeletonProps) {
  const opacity = useSharedValue(1);

  useEffect(() => {
    opacity.value = withRepeat(
      withSequence(
        withTiming(0.4, { duration: 700 }),
        withTiming(1.0, { duration: 700 }),
      ),
      -1,   // infinite
      false, // don't reverse (sequence already does both directions)
    );
    return () => cancelAnimation(opacity);
  }, [opacity]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.base,
        { width: width as any, height, borderRadius },
        animStyle,
        style,
      ]}
    />
  );
}

// Row of short + long skeletons — handy for text lines
export function SkeletonText({
  lines = 2,
  style,
}: { lines?: number; style?: ViewStyle }) {
  return (
    <Animated.View style={style}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          width={i === lines - 1 ? '60%' : '100%'}
          height={12}
          borderRadius={6}
          style={i > 0 ? { marginTop: 8 } : undefined}
        />
      ))}
    </Animated.View>
  );
}

// Card-shaped skeleton block
export function SkeletonCard({
  height = 120,
  style,
}: { height?: number; style?: ViewStyle }) {
  return (
    <Skeleton
      width="100%"
      height={height}
      borderRadius={radii.xl}
      style={style}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.neutral[200],
  },
});
