import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { OnboardingParamList } from '../../navigation/types';
import { colors, spacing, fontSize, fontWeight, borderRadius, shadows } from '../../theme';

type Props = NativeStackScreenProps<OnboardingParamList, 'Screen1Welcome'>;

export default function Screen1Welcome({ navigation }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.root,
        { paddingTop: insets.top, paddingBottom: insets.bottom + spacing[6] },
      ]}
    >
      {/* Decorative background circles */}
      <View style={styles.circleLarge} />
      <View style={styles.circleSmall} />

      {/* Logo area */}
      <Animated.View entering={FadeIn.duration(600)} style={styles.logoArea}>
        <View style={styles.iconBadge}>
          <Text style={styles.iconEmoji}>🌿</Text>
        </View>
        <Text style={styles.appName}>UnPlug</Text>
      </Animated.View>

      {/* Hero copy */}
      <Animated.View
        entering={FadeInDown.delay(200).duration(500).springify()}
        style={styles.heroArea}
      >
        <Text style={styles.tagline}>Take back{'\n'}your time.</Text>
        <Text style={styles.description}>
          Understand your screen habits, set meaningful goals, and build focus
          — one day at a time.
        </Text>
      </Animated.View>

      {/* Bullet features */}
      <Animated.View
        entering={FadeInDown.delay(350).duration(500).springify()}
        style={styles.features}
      >
        {FEATURES.map((f) => (
          <View key={f.text} style={styles.featureRow}>
            <Text style={styles.featureIcon}>{f.icon}</Text>
            <Text style={styles.featureText}>{f.text}</Text>
          </View>
        ))}
      </Animated.View>

      {/* CTA */}
      <Animated.View
        entering={FadeInDown.delay(500).duration(500).springify()}
        style={styles.ctaArea}
      >
        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.ctaBtn}
          onPress={() => navigation.navigate('Screen2UsageHabits')}
        >
          <Text style={styles.ctaLabel}>Get started</Text>
        </TouchableOpacity>
        <Text style={styles.privacyNote}>
          Your data stays on your device. No accounts required.
        </Text>
      </Animated.View>
    </View>
  );
}

const FEATURES = [
  { icon: '📊', text: 'Track screen time across all apps' },
  { icon: '🛑', text: 'Block distracting apps when it matters' },
  { icon: '🏆', text: 'Build streaks and earn XP rewards' },
];

const styles = StyleSheet.create({
  root: {
    flex:            1,
    backgroundColor: colors.background,
    paddingHorizontal: spacing[6],
    justifyContent:  'space-between',
    overflow:        'hidden',
  },

  // Decorative circles
  circleLarge: {
    position:        'absolute',
    top:             -120,
    right:           -80,
    width:           320,
    height:          320,
    borderRadius:    160,
    backgroundColor: colors.primary[100],
    opacity:         0.6,
  },
  circleSmall: {
    position:        'absolute',
    bottom:          100,
    left:            -60,
    width:           200,
    height:          200,
    borderRadius:    100,
    backgroundColor: colors.accent[100],
    opacity:         0.5,
  },

  logoArea: {
    alignItems:  'center',
    marginTop:   spacing[16],
  },
  iconBadge: {
    width:           72,
    height:          72,
    borderRadius:    borderRadius['2xl'],
    backgroundColor: colors.primary[500],
    alignItems:      'center',
    justifyContent:  'center',
    marginBottom:    spacing[3],
    ...shadows.md,
  },
  iconEmoji: {
    fontSize: 36,
  },
  appName: {
    fontSize:   fontSize['4xl'],
    fontWeight: fontWeight.black,
    color:      colors.primary[700],
    letterSpacing: -1,
  },

  heroArea: {
    marginTop: spacing[8],
  },
  tagline: {
    fontSize:    fontSize['5xl'],
    fontWeight:  fontWeight.black,
    color:       colors.text.primary,
    lineHeight:  fontSize['5xl'] * 1.1,
    marginBottom: spacing[4],
  },
  description: {
    fontSize:   fontSize.md,
    color:      colors.text.secondary,
    lineHeight: fontSize.md * 1.6,
  },

  features: {
    gap:       spacing[3],
    marginTop: spacing[6],
  },
  featureRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           spacing[3],
  },
  featureIcon: {
    fontSize: 20,
    width:    28,
  },
  featureText: {
    fontSize:   fontSize.base,
    color:      colors.text.secondary,
    fontWeight: fontWeight.medium,
  },

  ctaArea: {
    marginTop: spacing[6],
  },
  ctaBtn: {
    backgroundColor: colors.primary[500],
    borderRadius:    borderRadius.xl,
    paddingVertical: spacing[4],
    alignItems:      'center',
    ...shadows.md,
  },
  ctaLabel: {
    fontSize:   fontSize.lg,
    fontWeight: fontWeight.bold,
    color:      colors.white,
  },
  privacyNote: {
    marginTop:  spacing[3],
    fontSize:   fontSize.sm,
    color:      colors.text.tertiary,
    textAlign:  'center',
  },
});
