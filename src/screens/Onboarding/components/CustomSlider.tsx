/**
 * CustomSlider — a horizontal drag slider built with Reanimated + Gesture Handler.
 * No external slider library required.
 *
 * Props:
 *   min / max       — numeric range
 *   step            — snapping increment (default 1)
 *   value           — controlled value
 *   onChange        — called when the value changes (after snapping)
 *   width           — total track width in pixels
 *   label           — optional formatter; default shows the raw value
 */

import React, { useCallback } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import {
  Gesture,
  GestureDetector,
} from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  runOnJS,
  withSpring,
} from 'react-native-reanimated';
import { colors, spacing, borderRadius, fontSize, fontWeight } from '../../../theme';

const THUMB_SIZE    = 28;
const TRACK_HEIGHT  = 6;

interface Props {
  min:      number;
  max:      number;
  step?:    number;
  value:    number;
  onChange: (value: number) => void;
  width:    number;
  label?:   (v: number) => string;
}

export default function CustomSlider({
  min,
  max,
  step = 1,
  value,
  onChange,
  width,
  label,
}: Props) {
  const trackWidth  = width - THUMB_SIZE;
  const pct         = (value - min) / (max - min);
  const thumbX      = useSharedValue(pct * trackWidth);
  const startX      = useSharedValue(0);

  const snap = useCallback(
    (raw: number) => {
      'worklet';
      const clamped   = Math.max(0, Math.min(trackWidth, raw));
      const ratio     = clamped / trackWidth;
      const rawValue  = min + ratio * (max - min);
      const stepped   = Math.round(rawValue / step) * step;
      const snapped   = Math.max(min, Math.min(max, stepped));
      const snapPct   = (snapped - min) / (max - min);
      return { snapped, snapX: snapPct * trackWidth };
    },
    [min, max, step, trackWidth],
  );

  const gesture = Gesture.Pan()
    .onBegin(() => {
      startX.value = thumbX.value;
    })
    .onUpdate((e) => {
      const raw = startX.value + e.translationX;
      const { snapX } = snap(raw);
      thumbX.value = snapX;
    })
    .onEnd((e) => {
      const raw = startX.value + e.translationX;
      const { snapped, snapX } = snap(raw);
      thumbX.value = withSpring(snapX, { damping: 20, stiffness: 300 });
      runOnJS(onChange)(snapped);
    });

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: thumbX.value }],
  }));

  const fillStyle = useAnimatedStyle(() => ({
    width: thumbX.value + THUMB_SIZE / 2,
  }));

  return (
    <View style={[styles.container, { width }]}>
      <GestureDetector gesture={gesture}>
        <View style={styles.hitArea}>
          {/* Track background */}
          <View style={[styles.track, { width: trackWidth + THUMB_SIZE }]} />
          {/* Fill */}
          <Animated.View style={[styles.fill, fillStyle]} />
          {/* Thumb */}
          <Animated.View style={[styles.thumb, thumbStyle]} />
        </View>
      </GestureDetector>

      {/* Min / max labels */}
      <View style={styles.labels}>
        <Text style={styles.rangeLabel}>{label ? label(min) : min}</Text>
        <Text style={styles.rangeLabel}>{label ? label(max) : max}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'flex-start',
  },
  hitArea: {
    height:         THUMB_SIZE,
    justifyContent: 'center',
    position:       'relative',
  },
  track: {
    height:          TRACK_HEIGHT,
    backgroundColor: colors.neutral[200],
    borderRadius:    borderRadius.full,
    position:        'absolute',
    left:            0,
    top:             (THUMB_SIZE - TRACK_HEIGHT) / 2,
  },
  fill: {
    height:          TRACK_HEIGHT,
    backgroundColor: colors.primary[400],
    borderRadius:    borderRadius.full,
    position:        'absolute',
    left:            0,
    top:             (THUMB_SIZE - TRACK_HEIGHT) / 2,
  },
  thumb: {
    width:           THUMB_SIZE,
    height:          THUMB_SIZE,
    borderRadius:    borderRadius.full,
    backgroundColor: colors.primary[500],
    position:        'absolute',
    top:             0,
    left:            0,
    shadowColor:     '#000',
    shadowOffset:    { width: 0, height: 2 },
    shadowOpacity:   0.15,
    shadowRadius:    4,
    elevation:       4,
  },
  labels: {
    flexDirection:  'row',
    justifyContent: 'space-between',
    marginTop:      spacing[1.5],
    width:          '100%',
  },
  rangeLabel: {
    fontSize:   fontSize.sm,
    fontWeight: fontWeight.medium,
    color:      colors.text.tertiary,
  },
});
