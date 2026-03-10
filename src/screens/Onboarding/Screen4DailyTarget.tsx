/**
 * Screen 4 — Daily Target
 *
 * UI:
 *   • Circular progress ring (two-semicircle CSS technique, no SVG)
 *     showing the selected daily screen-time goal.
 *   • CustomSlider below for adjusting the value (1–8 hours).
 *   • Per-app toggle list for the apps selected on Screen 2.
 */

import React, { useMemo } from 'react';
import {
  View,
  Text,
  Switch,
  StyleSheet,
  useWindowDimensions,
  ScrollView,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { OnboardingParamList } from '../../navigation/types';
import { useOnboarding } from './OnboardingContext';
import OnboardingLayout from './components/OnboardingLayout';
import CustomSlider from './components/CustomSlider';
import {
  colors, spacing, fontSize, fontWeight, borderRadius, shadows,
} from '../../theme';

type Props = NativeStackScreenProps<OnboardingParamList, 'Screen4DailyTarget'>;

// ─────────────────────────────────────────────────────────────────────────────
//  Circular Ring (two-semicircle approach)
// ─────────────────────────────────────────────────────────────────────────────

const RING_SIZE   = 200;
const RING_BORDER = 16;

interface RingProps {
  /** 0.0 – 1.0 */
  progress: number;
  label:    string;
  sublabel: string;
}

function CircularRing({ progress, label, sublabel }: RingProps) {
  // Clamp to [0, 1]
  const p = Math.max(0, Math.min(1, progress));

  // We use two half-circle Views clipped to reveal the progress arc.
  // Left half covers 180° (0.5 of the circle).
  // Right half covers the remaining portion.
  const leftRotation  = p >= 0.5 ? 180 : p * 360;
  const rightRotation = p >= 0.5 ? (p - 0.5) * 360 : 0;

  return (
    <View style={styles.ringWrapper}>
      {/* Background full circle */}
      <View style={styles.ringBg} />

      {/* Right semicircle (fills first 0–180°) */}
      <View style={styles.ringHalfContainer}>
        <View
          style={[
            styles.ringHalf,
            styles.ringHalfRight,
            { transform: [{ rotate: `${rightRotation}deg` }] },
          ]}
        />
      </View>

      {/* Left semicircle (fills 180–360°) */}
      <View style={[styles.ringHalfContainer, styles.ringHalfContainerLeft]}>
        <View
          style={[
            styles.ringHalf,
            styles.ringHalfLeft,
            { transform: [{ rotate: `${leftRotation}deg` }] },
          ]}
        />
      </View>

      {/* Inner white circle (creates the "donut" gap) */}
      <View style={styles.ringInner} />

      {/* Center label */}
      <View style={styles.ringCenter}>
        <Text style={styles.ringLabel}>{label}</Text>
        <Text style={styles.ringSublabel}>{sublabel}</Text>
      </View>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Screen
// ─────────────────────────────────────────────────────────────────────────────

export default function Screen4DailyTarget({ navigation }: Props) {
  const { data, setDailyScreenTimeHours, updateAppLimit } = useOnboarding();
  const { width } = useWindowDimensions();
  const sliderWidth = width - spacing[6] * 2;

  const progress = useMemo(
    () => (data.dailyScreenTimeHours - 1) / (8 - 1),
    [data.dailyScreenTimeHours],
  );

  return (
    <OnboardingLayout
      step={4}
      title="Set your daily target"
      subtitle="How much screen time is okay for you? You can always change this later."
      onBack={() => navigation.goBack()}
      onNext={() => navigation.navigate('Screen5Permissions')}
    >
      {/* Ring + slider */}
      <View style={styles.ringRow}>
        <CircularRing
          progress={progress}
          label={`${data.dailyScreenTimeHours}h`}
          sublabel="per day"
        />
      </View>

      <View style={styles.sliderSection}>
        <CustomSlider
          min={1}
          max={8}
          step={1}
          value={data.dailyScreenTimeHours}
          onChange={setDailyScreenTimeHours}
          width={sliderWidth}
          label={(v) => `${v}h`}
        />
      </View>

      {/* Per-app limits */}
      {data.appsWithLimits.length > 0 && (
        <View style={styles.appLimitsSection}>
          <Text style={styles.appLimitsTitle}>Per-app daily limits</Text>
          <Text style={styles.appLimitsHint}>
            Enable to set a separate cap for each app.
          </Text>
          {data.appsWithLimits.map((item) => (
            <View key={item.appLabel} style={styles.appRow}>
              <View style={styles.appInfo}>
                <Text style={styles.appLabel}>{item.appLabel}</Text>
                {item.enabled && (
                  <Text style={styles.appLimit}>{item.limitMins} min / day</Text>
                )}
              </View>
              <Switch
                value={item.enabled}
                onValueChange={(v) =>
                  updateAppLimit(item.appLabel, { enabled: v })
                }
                trackColor={{
                  false: colors.neutral[200],
                  true:  colors.primary[400],
                }}
                thumbColor={item.enabled ? colors.primary[600] : colors.neutral[400]}
              />
            </View>
          ))}
        </View>
      )}
    </OnboardingLayout>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Styles
// ─────────────────────────────────────────────────────────────────────────────

const HALF = RING_SIZE / 2;

const styles = StyleSheet.create({
  ringRow: {
    alignItems: 'center',
    marginBottom: spacing[6],
  },

  // ── Ring ──
  ringWrapper: {
    width:          RING_SIZE,
    height:         RING_SIZE,
    position:       'relative',
    alignItems:     'center',
    justifyContent: 'center',
  },
  ringBg: {
    position:        'absolute',
    width:           RING_SIZE,
    height:          RING_SIZE,
    borderRadius:    HALF,
    backgroundColor: colors.neutral[100],
  },
  ringHalfContainer: {
    position: 'absolute',
    width:    RING_SIZE,
    height:   RING_SIZE,
    overflow: 'hidden',
    left:     HALF, // clip right half
  },
  ringHalfContainerLeft: {
    left:  0,
    right: HALF,
  },
  ringHalf: {
    position:        'absolute',
    width:           RING_SIZE,
    height:          RING_SIZE,
    borderRadius:    HALF,
    backgroundColor: colors.primary[400],
  },
  ringHalfRight: {
    left:             -HALF,
    transformOrigin:  `${HALF}px ${HALF}px`,
  },
  ringHalfLeft: {
    left:             0,
    transformOrigin:  `${HALF}px ${HALF}px`,
  },
  ringInner: {
    position:        'absolute',
    width:           RING_SIZE - RING_BORDER * 2,
    height:          RING_SIZE - RING_BORDER * 2,
    borderRadius:    (RING_SIZE - RING_BORDER * 2) / 2,
    backgroundColor: colors.background,
  },
  ringCenter: {
    position:       'absolute',
    alignItems:     'center',
    justifyContent: 'center',
  },
  ringLabel: {
    fontSize:   fontSize['4xl'],
    fontWeight: fontWeight.black,
    color:      colors.primary[600],
    lineHeight: fontSize['4xl'] * 1.1,
  },
  ringSublabel: {
    fontSize:   fontSize.sm,
    fontWeight: fontWeight.medium,
    color:      colors.text.tertiary,
  },

  // ── Slider ──
  sliderSection: {
    marginBottom: spacing[8],
  },

  // ── App limits ──
  appLimitsSection: {
    marginTop: spacing[2],
  },
  appLimitsTitle: {
    fontSize:     fontSize.md,
    fontWeight:   fontWeight.semibold,
    color:        colors.text.primary,
    marginBottom: spacing[1],
  },
  appLimitsHint: {
    fontSize:     fontSize.sm,
    color:        colors.text.tertiary,
    marginBottom: spacing[4],
  },
  appRow: {
    flexDirection:   'row',
    alignItems:      'center',
    justifyContent:  'space-between',
    paddingVertical: spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  appInfo: {
    flex: 1,
  },
  appLabel: {
    fontSize:   fontSize.base,
    fontWeight: fontWeight.medium,
    color:      colors.text.primary,
  },
  appLimit: {
    fontSize:  fontSize.sm,
    color:     colors.primary[500],
    marginTop: spacing[0.5],
  },
});
