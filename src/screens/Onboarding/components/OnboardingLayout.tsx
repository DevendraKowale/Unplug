/**
 * OnboardingLayout — shared screen wrapper for all 5 onboarding screens.
 *
 * Renders:
 *  - Safe-area top pad
 *  - StepIndicator (top-right)
 *  - Scrollable content area (children)
 *  - Fixed bottom bar with Back + Next/CTA buttons
 */

import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import StepIndicator from './StepIndicator';
import { colors, spacing, fontSize, fontWeight, borderRadius, shadows } from '../../../theme';

const TOTAL_STEPS = 5;

interface Props {
  step:           number;           // 1-based
  title:          string;
  subtitle?:      string;
  onNext:         () => void;
  onBack?:        () => void;       // omit on Screen 1
  nextLabel?:     string;           // default 'Continue'
  nextDisabled?:  boolean;
  children:       React.ReactNode;
}

export default function OnboardingLayout({
  step,
  title,
  subtitle,
  onNext,
  onBack,
  nextLabel = 'Continue',
  nextDisabled = false,
  children,
}: Props) {
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.root, { paddingTop: insets.top + spacing[4] }]}>
        {/* Header row */}
        <View style={styles.header}>
          <StepIndicator total={TOTAL_STEPS} current={step} />
          <Text style={styles.stepLabel}>{step} / {TOTAL_STEPS}</Text>
        </View>

        {/* Scrollable body */}
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View entering={FadeInDown.duration(350).springify()}>
            <Text style={styles.title}>{title}</Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </Animated.View>

          <Animated.View
            entering={FadeInDown.delay(80).duration(350).springify()}
            style={styles.content}
          >
            {children}
          </Animated.View>
        </ScrollView>

        {/* Bottom action bar */}
        <View
          style={[
            styles.bottomBar,
            { paddingBottom: insets.bottom + spacing[4] },
          ]}
        >
          {onBack ? (
            <TouchableOpacity
              onPress={onBack}
              activeOpacity={0.7}
              style={styles.backBtn}
            >
              <Text style={styles.backLabel}>Back</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.backPlaceholder} />
          )}

          <TouchableOpacity
            onPress={onNext}
            disabled={nextDisabled}
            activeOpacity={0.85}
            style={[styles.nextBtn, nextDisabled && styles.nextBtnDisabled]}
          >
            <Text style={styles.nextLabel}>{nextLabel}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },

  root: {
    flex:            1,
    backgroundColor: colors.background,
    paddingHorizontal: spacing[6],
  },

  header: {
    flexDirection:  'row',
    alignItems:     'center',
    justifyContent: 'space-between',
    marginBottom:   spacing[8],
  },

  stepLabel: {
    fontSize:   fontSize.sm,
    fontWeight: fontWeight.medium,
    color:      colors.text.tertiary,
  },

  scrollContent: {
    paddingBottom: spacing[4],
  },

  title: {
    fontSize:    fontSize['3xl'],
    fontWeight:  fontWeight.bold,
    color:       colors.text.primary,
    lineHeight:  fontSize['3xl'] * 1.2,
    marginBottom: spacing[2],
  },

  subtitle: {
    fontSize:     fontSize.md,
    color:        colors.text.secondary,
    lineHeight:   fontSize.md * 1.5,
    marginBottom: spacing[6],
  },

  content: {
    marginTop: spacing[2],
  },

  bottomBar: {
    flexDirection:   'row',
    alignItems:      'center',
    justifyContent:  'space-between',
    paddingTop:      spacing[4],
    borderTopWidth:  1,
    borderTopColor:  colors.borderLight,
    backgroundColor: colors.background,
  },

  backBtn: {
    paddingVertical:   spacing[3],
    paddingHorizontal: spacing[4],
  },

  backPlaceholder: {
    width: 80,
  },

  backLabel: {
    fontSize:   fontSize.md,
    fontWeight: fontWeight.medium,
    color:      colors.text.secondary,
  },

  nextBtn: {
    flex:              1,
    marginLeft:        spacing[4],
    paddingVertical:   spacing[4],
    borderRadius:      borderRadius.xl,
    backgroundColor:   colors.primary[500],
    alignItems:        'center',
    ...shadows.sm,
  },

  nextBtnDisabled: {
    backgroundColor: colors.neutral[300],
  },

  nextLabel: {
    fontSize:   fontSize.md,
    fontWeight: fontWeight.semibold,
    color:      colors.white,
  },
});
