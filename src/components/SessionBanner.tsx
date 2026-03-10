/**
 * SessionBanner
 *
 * Persistent animated banner rendered at the root navigator level.
 * Slides in from the top whenever a focus session is active and the user
 * is not already on the ActiveSession screen.
 *
 * Tapping the banner navigates to ActiveSession.
 */

import React, { useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBlockStore } from '../store/blockStore';
import { useFocusSession, formatCountdown } from '../hooks/useFocusSession';
import { colors, spacing, fontSize, fontWeight, borderRadius, shadows } from '../theme';

// ─────────────────────────────────────────────────────────────────────────────
//  Props
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  /** Pass true when the user is already viewing ActiveSession. */
  hidden?:     boolean;
  onPressBanner?: () => void;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Component
// ─────────────────────────────────────────────────────────────────────────────

const BANNER_HEIGHT = 56;
const SPRING_CONFIG = { damping: 18, stiffness: 220 };

export default function SessionBanner({ hidden = false, onPressBanner }: Props) {
  const insets     = useSafeAreaInsets();
  const { isActive, remainingMs, isIndefinite, elapsedMs, blockMode } = useFocusSession();

  const translateY = useSharedValue(-BANNER_HEIGHT - insets.top);
  const opacity    = useSharedValue(0);

  const shouldShow = isActive && !hidden;

  useEffect(() => {
    if (shouldShow) {
      translateY.value = withSpring(0, SPRING_CONFIG);
      opacity.value    = withTiming(1, { duration: 200 });
    } else {
      translateY.value = withSpring(-BANNER_HEIGHT - insets.top, SPRING_CONFIG);
      opacity.value    = withTiming(0, { duration: 150 });
    }
  }, [shouldShow]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity:   opacity.value,
  }));

  if (!isActive) return null;

  const timeLabel = isIndefinite
    ? `${Math.floor(elapsedMs / 60_000)} min elapsed`
    : formatCountdown(remainingMs);

  const modeColor = blockMode === 'hard' ? colors.error : colors.primary[500];

  return (
    <Animated.View
      style={[
        styles.banner,
        { paddingTop: insets.top + spacing[2] },
        animStyle,
      ]}
      pointerEvents={shouldShow ? 'box-none' : 'none'}
    >
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={onPressBanner}
        style={styles.inner}
      >
        {/* Left: mode indicator dot + label */}
        <View style={styles.left}>
          <View style={[styles.dot, { backgroundColor: modeColor }]} />
          <View>
            <Text style={styles.title}>Focus Session</Text>
            <Text style={styles.subtitle}>
              {blockMode === 'hard' ? 'Hard block' : 'Gentle block'} · tap to open
            </Text>
          </View>
        </View>

        {/* Right: countdown / elapsed */}
        <View style={styles.right}>
          <Text style={styles.timer}>{timeLabel}</Text>
          {!isIndefinite && (
            <Text style={styles.timerLabel}>remaining</Text>
          )}
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Styles
// ─────────────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  banner: {
    position:        'absolute',
    top:             0,
    left:            0,
    right:           0,
    backgroundColor: colors.primary[700],
    zIndex:          999,
    ...shadows.lg,
  },
  inner: {
    flexDirection:   'row',
    alignItems:      'center',
    justifyContent:  'space-between',
    paddingHorizontal: spacing[5],
    paddingBottom:   spacing[3],
    minHeight:       BANNER_HEIGHT,
  },
  left: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           spacing[3],
  },
  dot: {
    width:        10,
    height:       10,
    borderRadius: 5,
  },
  title: {
    fontSize:   fontSize.base,
    fontWeight: fontWeight.bold,
    color:      colors.white,
  },
  subtitle: {
    fontSize:  fontSize.xs,
    color:     colors.primary[200],
    marginTop: 1,
  },
  right: {
    alignItems: 'flex-end',
  },
  timer: {
    fontSize:   fontSize.lg,
    fontWeight: fontWeight.bold,
    color:      colors.white,
    fontVariant: ['tabular-nums'],
  },
  timerLabel: {
    fontSize: fontSize.xs,
    color:    colors.primary[200],
  },
});
