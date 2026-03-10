/**
 * MindfulPromptScreen
 *
 * Full-screen mindfulness interstitial shown in three contexts:
 *
 *   trigger='gentleOverride'  → ReflectionCard   (one of 30 reflection Qs)
 *   trigger='focusStart'      → BreathingExercise (animated 4-7-8 / box / etc.)
 *   trigger='checkIn'         → GroundingExercise (5-4-3-2-1 sensory walkthrough)
 *
 * Animation:  The whole screen fades in softly via Reanimated FadeIn.
 *
 * Pending-action bridge:
 *   The triggering screen calls mindfulPromptService.setPendingAction(fn)
 *   BEFORE navigating here.  When the user taps "Continue / Begin / Done",
 *   consumePendingAction() is called.  If there's no pending action,
 *   the screen just goes back.
 */

import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
  Platform,
  Keyboard,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withRepeat,
  withSequence,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp }          from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import {
  mindfulPromptService,
  type MindfulPrompt,
  type ReflectionPrompt,
  type BreathingPrompt,
  type GroundingPrompt,
  type BreathingPhase,
} from '../../services/mindfulPromptService';
import type { RootStackParamList } from '../../navigation/types';
import {
  colors, spacing, fontSize, fontWeight, borderRadius, shadows,
} from '../../theme';

// ─────────────────────────────────────────────────────────────────────────────
//  Category display metadata
// ─────────────────────────────────────────────────────────────────────────────

const CATEGORY_META = {
  reflection: { label: 'Reflection',  emoji: '🌿', color: colors.primary[500] },
  intention:  { label: 'Intention',   emoji: '✨', color: colors.accent[500]   },
  breathing:  { label: 'Breathing',   emoji: '🌊', color: '#5B8DEF'            },
  grounding:  { label: 'Grounding',   emoji: '🌍', color: colors.primary[600]  },
} as const;

// ─────────────────────────────────────────────────────────────────────────────
//  ReflectionCard — for 'reflection' and 'intention' prompts
// ─────────────────────────────────────────────────────────────────────────────

function ReflectionCard({
  prompt,
  onContinue,
}: { prompt: ReflectionPrompt; onContinue: () => void }) {
  const [note, setNote] = useState('');

  const meta = CATEGORY_META[prompt.category];

  return (
    <ScrollView
      style={styles.exerciseScroll}
      contentContainerStyle={styles.exerciseContent}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* Category pill */}
      <View style={[styles.categoryPill, { backgroundColor: meta.color + '18' }]}>
        <Text style={styles.categoryPillEmoji}>{meta.emoji}</Text>
        <Text style={[styles.categoryPillLabel, { color: meta.color }]}>{meta.label}</Text>
      </View>

      {/* Context note */}
      {prompt.contextNote ? (
        <Text style={styles.contextNote}>{prompt.contextNote}</Text>
      ) : null}

      {/* Main question */}
      <Text style={styles.promptText}>{prompt.text}</Text>

      {/* Optional journal input */}
      <Text style={styles.inputLabel}>Your thoughts (optional)</Text>
      <TextInput
        style={styles.noteInput}
        placeholder="Write something, or just sit with the question…"
        placeholderTextColor={colors.text.tertiary}
        value={note}
        onChangeText={setNote}
        multiline
        maxLength={400}
        textAlignVertical="top"
        blurOnSubmit
      />

      {/* Continue */}
      <TouchableOpacity
        style={styles.continueBtn}
        activeOpacity={0.8}
        onPress={() => { Keyboard.dismiss(); onContinue(); }}
      >
        <Text style={styles.continueBtnLabel}>Continue</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  BreathingExercise — animated ring + phase counter
// ─────────────────────────────────────────────────────────────────────────────

const CIRCLE_MIN   = 100;
const CIRCLE_MAX   = 200;
const AURA_PADDING = 32; // extra radius of the outer "glow"

function BreathingExercise({
  prompt,
  onContinue,
}: { prompt: BreathingPrompt; onContinue: () => void }) {
  const phases      = prompt.phases as BreathingPhase[];
  const totalCycles = prompt.cycles;

  // ── Animation state ────────────────────────────────────────────────────────
  const circleSize  = useSharedValue(CIRCLE_MIN);
  const auraOpacity = useSharedValue(0.15);

  const [phaseIdx,   setPhaseIdx]   = useState(0);
  const [cycleNum,   setCycleNum]   = useState(1);
  const [timeLeft,   setTimeLeft]   = useState(phases[0].duration);
  const [completed,  setCompleted]  = useState(false);

  // Stable ref for advancePhase so Reanimated callback captures current fn
  const advanceRef = useRef<(pi: number, cn: number) => void>();

  const advancePhase = useCallback((currentPhaseIdx: number, currentCycle: number) => {
    const nextPhaseIdx = currentPhaseIdx + 1;
    if (nextPhaseIdx >= phases.length) {
      // Completed one full cycle
      if (currentCycle >= totalCycles) {
        setCompleted(true);
      } else {
        setCycleNum(currentCycle + 1);
        setPhaseIdx(0);
      }
    } else {
      setPhaseIdx(nextPhaseIdx);
    }
  }, [phases.length, totalCycles]);

  // Keep ref current
  useEffect(() => { advanceRef.current = advancePhase; }, [advancePhase]);

  // ── Drive circle animation on every phase change ───────────────────────────
  useEffect(() => {
    if (completed) return;

    const phase = phases[phaseIdx];
    if (!phase) return;

    const isExpand  = phase.label === 'Inhale';
    const isHold    = phase.label === 'Hold';
    const targetSize = (isExpand || isHold) ? CIRCLE_MAX : CIRCLE_MIN;
    const easing     = isExpand
      ? Easing.out(Easing.cubic)
      : isHold
        ? Easing.linear
        : Easing.in(Easing.cubic);

    circleSize.value = withTiming(targetSize, {
      duration: phase.duration * 1000,
      easing,
    }, (finished) => {
      if (finished) runOnJS(advanceRef.current!)(phaseIdx, cycleNum);
    });

    auraOpacity.value = withTiming(isExpand || isHold ? 0.25 : 0.08, {
      duration: phase.duration * 1000,
    });
  }, [phaseIdx, cycleNum, completed]);

  // ── Countdown clock (per phase) ────────────────────────────────────────────
  useEffect(() => {
    if (completed) return;
    const phase = phases[phaseIdx];
    if (!phase) return;
    setTimeLeft(phase.duration);
    const interval = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) { clearInterval(interval); return 0; }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [phaseIdx, cycleNum, completed]);

  // ── Animated styles ────────────────────────────────────────────────────────
  const circleStyle = useAnimatedStyle(() => ({
    width:        circleSize.value,
    height:       circleSize.value,
    borderRadius: circleSize.value / 2,
  }));

  const auraStyle = useAnimatedStyle(() => ({
    width:        circleSize.value + AURA_PADDING * 2,
    height:       circleSize.value + AURA_PADDING * 2,
    borderRadius: (circleSize.value + AURA_PADDING * 2) / 2,
    opacity:      auraOpacity.value,
  }));

  // ── Derived ────────────────────────────────────────────────────────────────
  const currentPhase = completed ? null : phases[phaseIdx];
  const meta         = CATEGORY_META.breathing;

  return (
    <View style={styles.exerciseContent}>
      {/* Category pill */}
      <View style={[styles.categoryPill, { backgroundColor: meta.color + '18' }]}>
        <Text style={styles.categoryPillEmoji}>{meta.emoji}</Text>
        <Text style={[styles.categoryPillLabel, { color: meta.color }]}>{meta.label}</Text>
      </View>

      {/* Exercise name + description */}
      <Text style={styles.exerciseName}>{prompt.name}</Text>
      <Text style={styles.exerciseDesc}>{prompt.text}</Text>

      {/* Animated breathing circle */}
      <View style={styles.circleWrapper}>
        {/* Aura glow */}
        <Animated.View style={[styles.aura, auraStyle, { backgroundColor: meta.color }]} />

        {/* Main circle */}
        <Animated.View style={[styles.breathCircle, circleStyle, { backgroundColor: meta.color }]}>
          {completed ? (
            <Text style={styles.circleCheck}>✓</Text>
          ) : (
            <>
              <Text style={styles.circlePhaseLabel}>{currentPhase?.label ?? ''}</Text>
              <Text style={styles.circleCountdown}>{timeLeft}</Text>
            </>
          )}
        </Animated.View>
      </View>

      {/* Phase instruction */}
      {!completed && currentPhase ? (
        <Animated.Text key={`${phaseIdx}-${cycleNum}`} entering={FadeIn.duration(250)} style={styles.phaseInstruction}>
          {currentPhase.instruction}
        </Animated.Text>
      ) : null}

      {/* Cycle counter */}
      {!completed && (
        <View style={styles.cycleRow}>
          {Array.from({ length: totalCycles }, (_, i) => (
            <View
              key={i}
              style={[
                styles.cycleDot,
                i < cycleNum - 1 && styles.cycleDotDone,
                i === cycleNum - 1 && styles.cycleDotActive,
              ]}
            />
          ))}
        </View>
      )}
      <Text style={styles.cycleLabel}>
        {completed
          ? 'Well done. Take a moment to notice how you feel.'
          : `Cycle ${cycleNum} of ${totalCycles}`}
      </Text>

      {/* Complete / skip */}
      {completed ? (
        <TouchableOpacity style={styles.continueBtn} activeOpacity={0.8} onPress={onContinue}>
          <Text style={styles.continueBtnLabel}>Begin Session</Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity style={styles.skipBtn} activeOpacity={0.75} onPress={onContinue}>
          <Text style={styles.skipBtnLabel}>Skip &amp; Begin</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  GroundingExercise — 5-4-3-2-1 step-by-step walkthrough
// ─────────────────────────────────────────────────────────────────────────────

function GroundingExercise({
  prompt,
  onContinue,
}: { prompt: GroundingPrompt; onContinue: () => void }) {
  const steps    = prompt.steps;
  const [step, setStep] = useState(0);
  const isLast   = step === steps.length - 1;
  const current  = steps[step];

  const meta = CATEGORY_META.grounding;

  // Progress bar pct
  const pct = (step + 1) / steps.length;

  return (
    <View style={styles.exerciseContent}>
      {/* Category pill */}
      <View style={[styles.categoryPill, { backgroundColor: meta.color + '18' }]}>
        <Text style={styles.categoryPillEmoji}>{meta.emoji}</Text>
        <Text style={[styles.categoryPillLabel, { color: meta.color }]}>{meta.label}</Text>
      </View>

      {/* Exercise name + intro */}
      <Text style={styles.exerciseName}>{prompt.name}</Text>
      <Text style={styles.exerciseDesc}>{prompt.text}</Text>

      {/* Progress bar */}
      <View style={styles.groundingProgress}>
        <View style={[styles.groundingFill, { width: `${pct * 100}%` }]} />
      </View>

      {/* Step card — key forces re-mount + fade-in per step */}
      <Animated.View
        key={step}
        entering={FadeIn.duration(350).springify()}
        style={styles.stepCard}
      >
        <Text style={styles.stepEmoji}>{current.emoji}</Text>
        <Text style={styles.stepCount}>{current.count}</Text>
        <Text style={styles.stepPrompt}>{current.prompt}</Text>
        <Text style={styles.stepHint}>{current.hint}</Text>
      </Animated.View>

      {/* Step dots */}
      <View style={styles.cycleRow}>
        {steps.map((_, i) => (
          <View
            key={i}
            style={[
              styles.cycleDot,
              i < step  && styles.cycleDotDone,
              i === step && styles.cycleDotActive,
            ]}
          />
        ))}
      </View>

      {/* Next / Done */}
      <TouchableOpacity
        style={styles.continueBtn}
        activeOpacity={0.8}
        onPress={() => {
          if (isLast) onContinue();
          else        setStep((s) => s + 1);
        }}
      >
        <Text style={styles.continueBtnLabel}>{isLast ? 'Done — Check In' : 'Next'}</Text>
      </TouchableOpacity>

      {/* Skip */}
      {!isLast && (
        <TouchableOpacity style={styles.skipBtn} activeOpacity={0.75} onPress={onContinue}>
          <Text style={styles.skipBtnLabel}>Skip exercise</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Main screen
// ─────────────────────────────────────────────────────────────────────────────

export default function MindfulPromptScreen() {
  const insets     = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route      = useRoute<RouteProp<RootStackParamList, 'MindfulPrompt'>>();

  const { trigger, promptId } = route.params;

  const prompt: MindfulPrompt = useMemo(
    () => promptId
      ? (mindfulPromptService.getById(promptId) ?? mindfulPromptService.getForTrigger(trigger))
      : mindfulPromptService.getForTrigger(trigger),
    [trigger, promptId],
  );

  // ── Continue / dismiss handler ─────────────────────────────────────────────
  const handleContinue = useCallback(() => {
    const action = mindfulPromptService.consumePendingAction();
    if (action) {
      action();
    } else {
      navigation.goBack();
    }
  }, [navigation]);

  // ── Dismiss without continuing ─────────────────────────────────────────────
  const handleDismiss = useCallback(() => {
    mindfulPromptService.consumePendingAction(); // discard pending action
    navigation.goBack();
  }, [navigation]);

  // ─────────────────────────────────────────────────────────────────────────

  return (
    <Animated.View
      entering={FadeIn.duration(500).easing(Easing.out(Easing.quad))}
      style={[
        styles.root,
        { paddingTop: insets.top, paddingBottom: insets.bottom },
      ]}
    >
      {/* Dismiss button */}
      <TouchableOpacity
        style={styles.dismissBtn}
        onPress={handleDismiss}
        hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
      >
        <Text style={styles.dismissIcon}>✕</Text>
      </TouchableOpacity>

      {/* Exercise content */}
      {prompt.category === 'reflection' || prompt.category === 'intention' ? (
        <ReflectionCard
          prompt={prompt as ReflectionPrompt}
          onContinue={handleContinue}
        />
      ) : prompt.category === 'breathing' ? (
        <View style={styles.centeredExercise}>
          <BreathingExercise
            prompt={prompt as BreathingPrompt}
            onContinue={handleContinue}
          />
        </View>
      ) : (
        <View style={styles.centeredExercise}>
          <GroundingExercise
            prompt={prompt as GroundingPrompt}
            onContinue={handleContinue}
          />
        </View>
      )}
    </Animated.View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Styles
// ─────────────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex:            1,
    backgroundColor: colors.background,
  },

  dismissBtn: {
    position: 'absolute',
    top:      spacing[5],
    right:    spacing[5],
    zIndex:   10,
    width:    36,
    height:   36,
    borderRadius:    18,
    backgroundColor: colors.neutral[100],
    alignItems:      'center',
    justifyContent:  'center',
  },
  dismissIcon: {
    fontSize:  fontSize.sm,
    color:     colors.text.tertiary,
    fontWeight: fontWeight.bold,
  },

  // ── Shared exercise layout ────────────────────────────────────────────────

  exerciseScroll: { flex: 1 },
  exerciseContent: {
    flex:              1,
    paddingHorizontal: spacing[6],
    paddingTop:        spacing[14], // clear dismiss button
    paddingBottom:     spacing[6],
  },
  centeredExercise: {
    flex:           1,
    paddingTop:     spacing[14],
  },

  categoryPill: {
    flexDirection:     'row',
    alignItems:        'center',
    alignSelf:         'flex-start',
    paddingHorizontal: spacing[3],
    paddingVertical:   spacing[1],
    borderRadius:      borderRadius.full,
    marginBottom:      spacing[5],
    gap:               spacing[1.5],
  },
  categoryPillEmoji: { fontSize: fontSize.base },
  categoryPillLabel: {
    fontSize:   fontSize.sm,
    fontWeight: fontWeight.semibold,
  },

  contextNote: {
    fontSize:     fontSize.sm,
    color:        colors.text.tertiary,
    fontStyle:    'italic',
    marginBottom: spacing[4],
    lineHeight:   fontSize.sm * 1.6,
  },

  // ── Reflection ────────────────────────────────────────────────────────────

  promptText: {
    fontSize:     fontSize['2xl'],
    fontWeight:   fontWeight.bold,
    color:        colors.text.primary,
    lineHeight:   fontSize['2xl'] * 1.35,
    marginBottom: spacing[7],
  },

  inputLabel: {
    fontSize:     fontSize.xs,
    fontWeight:   fontWeight.semibold,
    color:        colors.text.tertiary,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.8,
    marginBottom:  spacing[2],
  },
  noteInput: {
    borderWidth:       1.5,
    borderColor:       colors.neutral[200],
    borderRadius:      borderRadius.xl,
    padding:           spacing[4],
    fontSize:          fontSize.base,
    color:             colors.text.primary,
    backgroundColor:   colors.surface,
    minHeight:         100,
    marginBottom:      spacing[6],
    textAlignVertical: 'top',
  },

  // ── Breathing ─────────────────────────────────────────────────────────────

  exerciseName: {
    fontSize:     fontSize.xl,
    fontWeight:   fontWeight.bold,
    color:        colors.text.primary,
    marginBottom: spacing[2],
  },
  exerciseDesc: {
    fontSize:     fontSize.sm,
    color:        colors.text.secondary,
    lineHeight:   fontSize.sm * 1.6,
    marginBottom: spacing[6],
  },

  circleWrapper: {
    alignItems:     'center',
    justifyContent: 'center',
    height:         CIRCLE_MAX + AURA_PADDING * 2 + spacing[4],
    marginBottom:   spacing[4],
  },
  aura: {
    position: 'absolute',
  },
  breathCircle: {
    alignItems:      'center',
    justifyContent:  'center',
    ...shadows.lg,
  } as any,
  circlePhaseLabel: {
    fontSize:   fontSize.base,
    fontWeight: fontWeight.semibold,
    color:      colors.white,
    opacity:    0.85,
  },
  circleCountdown: {
    fontSize:   fontSize['4xl'],
    fontWeight: fontWeight.bold,
    color:      colors.white,
    lineHeight: fontSize['4xl'] * 1.1,
  },
  circleCheck: {
    fontSize:   fontSize['3xl'],
    fontWeight: fontWeight.bold,
    color:      colors.white,
  },

  phaseInstruction: {
    fontSize:     fontSize.sm,
    color:        colors.text.secondary,
    textAlign:    'center',
    lineHeight:   fontSize.sm * 1.6,
    marginBottom: spacing[4],
    paddingHorizontal: spacing[4],
  },

  // ── Grounding ─────────────────────────────────────────────────────────────

  groundingProgress: {
    height:          6,
    backgroundColor: colors.neutral[100],
    borderRadius:    borderRadius.full,
    overflow:        'hidden',
    marginBottom:    spacing[5],
  },
  groundingFill: {
    height:          '100%',
    backgroundColor: colors.primary[400],
    borderRadius:    borderRadius.full,
  },

  stepCard: {
    backgroundColor: colors.surface,
    borderRadius:    borderRadius['2xl'],
    padding:         spacing[6],
    alignItems:      'center',
    marginBottom:    spacing[5],
    ...shadows.md,
  },
  stepEmoji: {
    fontSize:     40,
    marginBottom: spacing[2],
  },
  stepCount: {
    fontSize:     fontSize['5xl'],
    fontWeight:   fontWeight.bold,
    color:        colors.primary[500],
    lineHeight:   fontSize['5xl'] * 1.1,
    marginBottom: spacing[2],
  },
  stepPrompt: {
    fontSize:     fontSize.lg,
    fontWeight:   fontWeight.bold,
    color:        colors.text.primary,
    textAlign:    'center',
    marginBottom: spacing[3],
  },
  stepHint: {
    fontSize:   fontSize.sm,
    color:      colors.text.secondary,
    textAlign:  'center',
    lineHeight: fontSize.sm * 1.6,
  },

  // ── Shared ────────────────────────────────────────────────────────────────

  cycleRow: {
    flexDirection:  'row',
    justifyContent: 'center',
    gap:            spacing[2],
    marginBottom:   spacing[2],
  },
  cycleDot: {
    width:           8,
    height:          8,
    borderRadius:    4,
    backgroundColor: colors.neutral[200],
  },
  cycleDotDone: {
    backgroundColor: colors.primary[300],
  },
  cycleDotActive: {
    backgroundColor: colors.primary[500],
    transform:       [{ scale: 1.25 }],
  },
  cycleLabel: {
    fontSize:     fontSize.sm,
    color:        colors.text.tertiary,
    textAlign:    'center',
    marginBottom: spacing[6],
  },

  continueBtn: {
    paddingVertical: spacing[4],
    borderRadius:    borderRadius.xl,
    backgroundColor: colors.primary[500],
    alignItems:      'center',
    marginBottom:    spacing[3],
    ...shadows.md,
  },
  continueBtnLabel: {
    fontSize:   fontSize.base,
    fontWeight: fontWeight.bold,
    color:      colors.white,
  },
  skipBtn: {
    paddingVertical: spacing[2],
    alignItems:      'center',
  },
  skipBtnLabel: {
    fontSize:  fontSize.sm,
    color:     colors.text.tertiary,
    fontWeight: fontWeight.medium,
  },
});
