/**
 * ActiveSessionScreen
 *
 * Full-screen focus timer shown while a session is running.
 * Presented as a modal from the root stack so it layers above the tab bar.
 *
 * Features:
 *  • Animated circular countdown ring (Reanimated, two-semicircle technique)
 *  • HH:MM:SS / MM:SS digital readout, updating every second
 *  • Auto-rotating motivational quotes (every 30 s, fade transition)
 *  • "End Early" button:
 *      Gentle mode → simple confirmation alert
 *      Hard mode   → type-to-confirm modal ("I want to stop")
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  StyleSheet,
  StatusBar,
  Platform,
  Keyboard,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  FadeIn,
  FadeOut,
  Easing,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { useFocusSession, formatCountdown } from '../../hooks/useFocusSession';
import { FOCUS_MODE_LABELS } from '../../store/blockStore';
import {
  colors, spacing, fontSize, fontWeight, borderRadius, shadows,
} from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'ActiveSession'>;

// ─────────────────────────────────────────────────────────────────────────────
//  Motivational quotes — rotate every QUOTE_INTERVAL_MS
// ─────────────────────────────────────────────────────────────────────────────

const QUOTES = [
  { text: 'Almost everything will work again if you unplug it for a few minutes.', author: 'Anne Lamott' },
  { text: 'The ability to focus is one of the most important skills you can develop.', author: 'Cal Newport' },
  { text: 'Where focus goes, energy flows.', author: 'Tony Robbins' },
  { text: 'In an age of distraction, nothing is so luxurious as paying attention.', author: 'Pico Iyer' },
  { text: 'You can do anything, but not everything.', author: 'David Allen' },
  { text: 'Focus on being productive instead of busy.', author: 'Tim Ferriss' },
  { text: 'The secret of getting ahead is getting started.', author: 'Mark Twain' },
  { text: 'It\'s not about having time, it\'s about making time.', author: 'Unknown' },
  { text: 'Deep work is not just an activity, it is a skill.', author: 'Cal Newport' },
  { text: 'Every moment of distraction is a moment away from what matters.', author: 'Unknown' },
];

const QUOTE_INTERVAL_MS = 30_000;

// ─────────────────────────────────────────────────────────────────────────────
//  Circular ring constants
// ─────────────────────────────────────────────────────────────────────────────

const RING_SIZE    = 240;
const RING_BORDER  = 18;
const RING_HALF    = RING_SIZE / 2;

// ─────────────────────────────────────────────────────────────────────────────
//  Hard-mode confirm modal
// ─────────────────────────────────────────────────────────────────────────────

const HARD_CONFIRM_PHRASE = 'I want to stop';

interface HardConfirmModalProps {
  visible:   boolean;
  onConfirm: () => void;
  onCancel:  () => void;
}

function HardConfirmModal({ visible, onConfirm, onCancel }: HardConfirmModalProps) {
  const [input, setInput] = useState('');
  const confirmed = input.trim().toLowerCase() === HARD_CONFIRM_PHRASE.toLowerCase();

  // Reset input when modal opens
  useEffect(() => { if (visible) setInput(''); }, [visible]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={modal.overlay}>
        <Animated.View entering={FadeIn.duration(200)} style={modal.box}>
          <Text style={modal.icon}>🔒</Text>
          <Text style={modal.title}>Hard block active</Text>
          <Text style={modal.body}>
            You chose Hard mode to protect your focus. To end the session early,
            type the phrase below exactly:
          </Text>

          <View style={modal.phraseBox}>
            <Text style={modal.phraseText}>"{HARD_CONFIRM_PHRASE}"</Text>
          </View>

          <TextInput
            style={[modal.input, confirmed && modal.inputConfirmed]}
            placeholder={HARD_CONFIRM_PHRASE}
            placeholderTextColor={colors.text.tertiary}
            value={input}
            onChangeText={setInput}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={() => confirmed && onConfirm()}
          />

          <View style={modal.btnRow}>
            <TouchableOpacity
              style={modal.cancelBtn}
              onPress={() => { Keyboard.dismiss(); onCancel(); }}
            >
              <Text style={modal.cancelLabel}>Keep going</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[modal.confirmBtn, !confirmed && modal.confirmBtnDisabled]}
              disabled={!confirmed}
              onPress={() => { Keyboard.dismiss(); onConfirm(); }}
            >
              <Text style={modal.confirmLabel}>End session</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Animated ring
// ─────────────────────────────────────────────────────────────────────────────

function ProgressRing({ progress }: { progress: number }) {
  const rightRot = useSharedValue(0);
  const leftRot  = useSharedValue(0);

  useEffect(() => {
    const p = Math.max(0, Math.min(1, progress));
    rightRot.value = withTiming(
      Math.min(p * 360, 180),
      { duration: 800, easing: Easing.out(Easing.quad) },
    );
    leftRot.value = withTiming(
      Math.max((p - 0.5) * 360, 0),
      { duration: 800, easing: Easing.out(Easing.quad) },
    );
  }, [progress]);

  const rightStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rightRot.value}deg` }],
  }));
  const leftStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${leftRot.value}deg` }],
  }));

  return (
    <View style={ring.wrapper}>
      {/* Background track */}
      <View style={ring.bg} />

      {/* Right half (fills first 0–180°) */}
      <View style={ring.clipRight}>
        <Animated.View style={[ring.half, ring.halfRight, rightStyle]} />
      </View>

      {/* Left half (fills 180–360°) */}
      <View style={ring.clipLeft}>
        <Animated.View style={[ring.half, ring.halfLeft, leftStyle]} />
      </View>

      {/* Inner donut hole */}
      <View style={ring.inner} />
    </View>
  );
}

const ring = StyleSheet.create({
  wrapper: {
    width:          RING_SIZE,
    height:         RING_SIZE,
    alignSelf:      'center',
    alignItems:     'center',
    justifyContent: 'center',
  },
  bg: {
    position:        'absolute',
    width:           RING_SIZE,
    height:          RING_SIZE,
    borderRadius:    RING_HALF,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  clipRight: {
    position:   'absolute',
    width:      RING_SIZE,
    height:     RING_SIZE,
    overflow:   'hidden',
    left:       RING_HALF,
  },
  clipLeft: {
    position:   'absolute',
    width:      RING_SIZE,
    height:     RING_SIZE,
    overflow:   'hidden',
    right:      RING_HALF,
  },
  half: {
    position:        'absolute',
    width:           RING_SIZE,
    height:          RING_SIZE,
    borderRadius:    RING_HALF,
    backgroundColor: colors.white,
    opacity:         0.9,
  },
  halfRight: {
    left:            -RING_HALF,
  },
  halfLeft: {
    left:            0,
  },
  inner: {
    position:        'absolute',
    width:           RING_SIZE - RING_BORDER * 2,
    height:          RING_SIZE - RING_BORDER * 2,
    borderRadius:    (RING_SIZE - RING_BORDER * 2) / 2,
    backgroundColor: colors.primary[600],
  },
});

// ─────────────────────────────────────────────────────────────────────────────
//  Main screen
// ─────────────────────────────────────────────────────────────────────────────

export default function ActiveSessionScreen({ navigation }: Props) {
  const insets  = useSafeAreaInsets();
  const session = useFocusSession();

  // ── Quote rotation ─────────────────────────────────────────────────────────
  const [quoteIndex, setQuoteIndex] = useState(
    () => Math.floor(Math.random() * QUOTES.length),
  );
  const [quoteFading, setQuoteFading] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setQuoteFading(true);
      setTimeout(() => {
        setQuoteIndex((i) => (i + 1) % QUOTES.length);
        setQuoteFading(false);
      }, 400);
    }, QUOTE_INTERVAL_MS);
    return () => clearInterval(interval);
  }, []);

  // ── End-early UI ───────────────────────────────────────────────────────────
  const [showHardModal, setShowHardModal] = useState(false);

  const handleEndEarly = useCallback(() => {
    if (session.blockMode === 'hard') {
      setShowHardModal(true);
    } else {
      Alert.alert(
        'End session early?',
        'You still have time remaining. Are you sure?',
        [
          { text: 'Keep going', style: 'cancel' },
          {
            text: 'End session',
            style: 'destructive',
            onPress: () => {
              session.endSession(false);
              navigation.goBack();
            },
          },
        ],
      );
    }
  }, [session.blockMode]);

  const handleHardConfirm = useCallback(() => {
    setShowHardModal(false);
    session.endSession(false);
    navigation.goBack();
  }, [session]);

  // ── Auto-dismiss when session completes ────────────────────────────────────
  useEffect(() => {
    if (!session.isActive) {
      navigation.goBack();
    }
  }, [session.isActive]);

  // ── Derived display values ─────────────────────────────────────────────────
  const quote           = QUOTES[quoteIndex];
  const modeName        = session.mode ? FOCUS_MODE_LABELS[session.mode] : 'Focus';
  const timeDisplay     = session.isIndefinite
    ? formatCountdown(session.elapsedMs)
    : formatCountdown(session.remainingMs);
  const timeLabel       = session.isIndefinite ? 'elapsed' : 'remaining';

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" backgroundColor={colors.primary[700]} />

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <View style={styles.header}>
        <Text style={styles.modeLabel}>{modeName}</Text>
        <View style={[styles.modeBadge, session.blockMode === 'hard' && styles.modeBadgeHard]}>
          <Text style={styles.modeBadgeText}>
            {session.blockMode === 'hard' ? '🔒 Hard' : '🌿 Gentle'}
          </Text>
        </View>
      </View>

      {/* ── Ring + timer ────────────────────────────────────────────────── */}
      <View style={styles.ringArea}>
        <ProgressRing progress={1 - session.progress} />

        {/* Center content floated over the ring */}
        <View style={styles.ringCenter} pointerEvents="none">
          <Text style={styles.timeDisplay}>{timeDisplay}</Text>
          <Text style={styles.timeLabel}>{timeLabel}</Text>
        </View>
      </View>

      {/* ── Quote ───────────────────────────────────────────────────────── */}
      <Animated.View
        key={quoteIndex}
        entering={FadeIn.duration(400)}
        exiting={FadeOut.duration(400)}
        style={styles.quoteCard}
      >
        <Text style={styles.quoteText}>"{quote.text}"</Text>
        <Text style={styles.quoteAuthor}>— {quote.author}</Text>
      </Animated.View>

      {/* ── Spacer ──────────────────────────────────────────────────────── */}
      <View style={{ flex: 1 }} />

      {/* ── End Early ───────────────────────────────────────────────────── */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing[4] }]}>
        <TouchableOpacity
          activeOpacity={0.75}
          style={styles.endBtn}
          onPress={handleEndEarly}
        >
          <Text style={styles.endBtnLabel}>End Early</Text>
        </TouchableOpacity>

        {session.blockMode === 'hard' && (
          <Text style={styles.hardHint}>
            Hard mode: you'll need to type a confirmation phrase to stop.
          </Text>
        )}
      </View>

      {/* ── Hard mode confirm modal ──────────────────────────────────────── */}
      <HardConfirmModal
        visible={showHardModal}
        onConfirm={handleHardConfirm}
        onCancel={() => setShowHardModal(false)}
      />
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Styles
// ─────────────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  root: {
    flex:            1,
    backgroundColor: colors.primary[600],
    alignItems:      'center',
  },

  header: {
    flexDirection:  'row',
    alignItems:     'center',
    justifyContent: 'space-between',
    width:          '100%',
    paddingHorizontal: spacing[6],
    paddingTop:     spacing[4],
    paddingBottom:  spacing[2],
  },
  modeLabel: {
    fontSize:   fontSize.lg,
    fontWeight: fontWeight.bold,
    color:      colors.white,
  },
  modeBadge: {
    paddingHorizontal: spacing[3],
    paddingVertical:   spacing[1],
    borderRadius:      borderRadius.full,
    backgroundColor:   'rgba(255,255,255,0.15)',
  },
  modeBadgeHard: {
    backgroundColor: 'rgba(231,111,81,0.3)',
  },
  modeBadgeText: {
    fontSize:   fontSize.sm,
    fontWeight: fontWeight.semibold,
    color:      colors.white,
  },

  ringArea: {
    marginTop:      spacing[8],
    alignItems:     'center',
    justifyContent: 'center',
    position:       'relative',
  },
  ringCenter: {
    position:       'absolute',
    alignItems:     'center',
    justifyContent: 'center',
  },
  timeDisplay: {
    fontSize:     fontSize['5xl'],
    fontWeight:   fontWeight.black,
    color:        colors.white,
    fontVariant:  ['tabular-nums'],
    lineHeight:   fontSize['5xl'] * 1.05,
  },
  timeLabel: {
    fontSize:   fontSize.sm,
    color:      colors.primary[200],
    fontWeight: fontWeight.medium,
    marginTop:  spacing[1],
  },

  quoteCard: {
    marginTop:         spacing[10],
    marginHorizontal:  spacing[8],
    alignItems:        'center',
  },
  quoteText: {
    fontSize:   fontSize.md,
    color:      'rgba(255,255,255,0.85)',
    textAlign:  'center',
    lineHeight: fontSize.md * 1.7,
    fontStyle:  'italic',
  },
  quoteAuthor: {
    marginTop:  spacing[3],
    fontSize:   fontSize.sm,
    color:      colors.primary[200],
    fontWeight: fontWeight.medium,
  },

  footer: {
    width:          '100%',
    paddingHorizontal: spacing[6],
    alignItems:     'center',
    gap:            spacing[3],
  },
  endBtn: {
    width:           '100%',
    paddingVertical: spacing[4],
    borderRadius:    borderRadius.xl,
    borderWidth:     1.5,
    borderColor:     'rgba(255,255,255,0.3)',
    alignItems:      'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  endBtnLabel: {
    fontSize:   fontSize.md,
    fontWeight: fontWeight.semibold,
    color:      colors.white,
  },
  hardHint: {
    fontSize:   fontSize.xs,
    color:      colors.primary[300],
    textAlign:  'center',
    lineHeight: fontSize.xs * 1.6,
  },
});

// ─────────────────────────────────────────────────────────────────────────────
//  Hard modal styles
// ─────────────────────────────────────────────────────────────────────────────

const modal = StyleSheet.create({
  overlay: {
    flex:            1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems:      'center',
    justifyContent:  'center',
    padding:         spacing[6],
  },
  box: {
    width:           '100%',
    backgroundColor: colors.surface,
    borderRadius:    borderRadius['2xl'],
    padding:         spacing[6],
    alignItems:      'center',
    ...shadows.xl,
  },
  icon: {
    fontSize:     40,
    marginBottom: spacing[3],
  },
  title: {
    fontSize:     fontSize.xl,
    fontWeight:   fontWeight.bold,
    color:        colors.text.primary,
    marginBottom: spacing[2],
  },
  body: {
    fontSize:     fontSize.base,
    color:        colors.text.secondary,
    textAlign:    'center',
    lineHeight:   fontSize.base * 1.6,
    marginBottom: spacing[4],
  },
  phraseBox: {
    backgroundColor:   colors.neutral[100],
    borderRadius:      borderRadius.lg,
    paddingVertical:   spacing[3],
    paddingHorizontal: spacing[4],
    marginBottom:      spacing[3],
    width:             '100%',
  },
  phraseText: {
    fontSize:   fontSize.base,
    fontWeight: fontWeight.semibold,
    color:      colors.text.primary,
    textAlign:  'center',
    fontStyle:  'italic',
  },
  input: {
    width:           '100%',
    borderWidth:     1.5,
    borderColor:     colors.neutral[300],
    borderRadius:    borderRadius.lg,
    padding:         spacing[4],
    fontSize:        fontSize.base,
    color:           colors.text.primary,
    backgroundColor: colors.surface,
    textAlign:       'center',
    marginBottom:    spacing[5],
  },
  inputConfirmed: {
    borderColor: colors.success,
  },
  btnRow: {
    flexDirection: 'row',
    gap:           spacing[3],
    width:         '100%',
  },
  cancelBtn: {
    flex:            1,
    paddingVertical: spacing[3.5],
    borderRadius:    borderRadius.lg,
    borderWidth:     1.5,
    borderColor:     colors.neutral[200],
    alignItems:      'center',
  },
  cancelLabel: {
    fontSize:   fontSize.base,
    fontWeight: fontWeight.semibold,
    color:      colors.text.secondary,
  },
  confirmBtn: {
    flex:            1,
    paddingVertical: spacing[3.5],
    borderRadius:    borderRadius.lg,
    backgroundColor: colors.error,
    alignItems:      'center',
  },
  confirmBtnDisabled: {
    backgroundColor: colors.neutral[300],
  },
  confirmLabel: {
    fontSize:   fontSize.base,
    fontWeight: fontWeight.semibold,
    color:      colors.white,
  },
});
