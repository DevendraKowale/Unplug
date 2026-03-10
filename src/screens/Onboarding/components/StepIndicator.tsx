import React from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { colors, spacing, borderRadius } from '../../../theme';

interface Props {
  total:   number;
  current: number; // 1-based
}

export default function StepIndicator({ total, current }: Props) {
  return (
    <View style={styles.row}>
      {Array.from({ length: total }, (_, i) => (
        <Dot key={i} active={i + 1 === current} passed={i + 1 < current} />
      ))}
    </View>
  );
}

function Dot({ active, passed }: { active: boolean; passed: boolean }) {
  const animStyle = useAnimatedStyle(() => ({
    width: withTiming(active ? 24 : 8, { duration: 250 }),
    backgroundColor: withTiming(
      active || passed ? colors.primary[500] : colors.neutral[300],
      { duration: 250 },
    ),
  }));

  return <Animated.View style={[styles.dot, animStyle]} />;
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           spacing[1.5],
  },
  dot: {
    height:       8,
    borderRadius: borderRadius.full,
  },
});
