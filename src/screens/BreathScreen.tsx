import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBreathAnimation } from '@/hooks/useBreathAnimation';
import { useTimer } from '@/hooks/useTimer';
import ScreenHeader from '@/components/ScreenHeader';
import theme from '@/theme';

export default function BreathScreen() {
  const insets = useSafeAreaInsets();
  const { animatedStyle } = useBreathAnimation();
  const { formatted, isRunning, start, pause, reset } = useTimer(300);
  const [phase, setPhase] = useState<'Inhale' | 'Hold' | 'Exhale'>('Inhale');

  return (
    <View style={[styles.root, { paddingBottom: insets.bottom }]}>
      <ScreenHeader title="Breathe" subtitle="Box breathing — 5 min" />

      <View style={styles.center}>
        {/* Animated orb */}
        <Animated.View style={[styles.orb, animatedStyle]} />

        <Text style={styles.phase}>{phase}</Text>
        <Text style={styles.timer}>{formatted}</Text>

        <Pressable
          style={[styles.controlBtn, isRunning && styles.pauseBtn]}
          onPress={isRunning ? pause : start}
        >
          <Text style={styles.controlLabel}>{isRunning ? 'Pause' : 'Start'}</Text>
        </Pressable>

        <Pressable onPress={reset} style={styles.resetBtn}>
          <Text style={styles.resetLabel}>Reset</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root:        { flex: 1, backgroundColor: theme.colors.background },
  center:      { flex: 1, alignItems: 'center', justifyContent: 'center', gap: theme.spacing[5] },
  orb: {
    width:           180,
    height:          180,
    borderRadius:    90,
    backgroundColor: theme.colors.primary[300],
    ...theme.shadows.lg,
  },
  phase:       { fontSize: theme.fontSize['2xl'], fontWeight: '600', color: theme.colors.primary[600] },
  timer:       { fontSize: theme.fontSize['4xl'], fontWeight: '700', color: theme.colors.text.primary, fontVariant: ['tabular-nums'] },
  controlBtn:  { backgroundColor: theme.colors.primary[500], paddingVertical: theme.spacing[3], paddingHorizontal: theme.spacing[10], borderRadius: theme.borderRadius.full },
  pauseBtn:    { backgroundColor: theme.colors.neutral[400] },
  controlLabel:{ fontSize: theme.fontSize.lg, fontWeight: '700', color: theme.colors.white },
  resetBtn:    { marginTop: -theme.spacing[2] },
  resetLabel:  { fontSize: theme.fontSize.md, color: theme.colors.text.secondary },
});
