/**
 * CheckInModal
 *
 * Quick daily check-in sheet for a challenge.
 * Collects: mood (1-5 emoji), goal-met toggle, optional note.
 *
 * On save: calls challengeStore.updateProgress + recordCheckIn.
 */

import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  Switch,
  StyleSheet,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated';
import { useChallengeStore } from '../../../store/challengeStore';
import type { CheckInMood } from '../../../store/challengeStore';
import {
  colors, spacing, fontSize, fontWeight, borderRadius, shadows,
} from '../../../theme';

// ─────────────────────────────────────────────────────────────────────────────
//  Mood map
// ─────────────────────────────────────────────────────────────────────────────

const MOOD_DATA: { value: CheckInMood; emoji: string; label: string }[] = [
  { value: 1, emoji: '😞', label: 'Rough' },
  { value: 2, emoji: '😕', label: 'Meh'   },
  { value: 3, emoji: '😐', label: 'Okay'  },
  { value: 4, emoji: '😊', label: 'Good'  },
  { value: 5, emoji: '😄', label: 'Great' },
];

// ─────────────────────────────────────────────────────────────────────────────
//  Props
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  visible:     boolean;
  challengeId: string;
  onClose:     () => void;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Component
// ─────────────────────────────────────────────────────────────────────────────

export default function CheckInModal({ visible, challengeId, onClose }: Props) {
  const updateProgress = useChallengeStore((s) => s.updateProgress);
  const recordCheckIn  = useChallengeStore((s) => s.recordCheckIn);
  const getTodayCheckIn = useChallengeStore((s) => s.getTodayCheckIn);

  const [mood,    setMood]    = useState<CheckInMood>(4);
  const [goalMet, setGoalMet] = useState(true);
  const [note,    setNote]    = useState('');

  // Pre-fill from today's existing check-in if present
  useEffect(() => {
    if (!visible) return;
    const existing = getTodayCheckIn();
    if (existing) {
      if (existing.mood)    setMood(existing.mood);
      if (existing.note)    setNote(existing.note);
      setGoalMet(existing.goalMet);
    } else {
      setMood(4);
      setGoalMet(true);
      setNote('');
    }
  }, [visible]);

  const handleSave = () => {
    Keyboard.dismiss();
    if (goalMet) {
      // Advance progress by 1 unit (one day checked in)
      updateProgress(challengeId, 1);
    }
    recordCheckIn({ completed: goalMet, mood, goalMet, note });
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />

        <Animated.View
          entering={SlideInDown.springify().damping(20)}
          style={styles.sheet}
        >
          {/* Handle */}
          <View style={styles.handle} />

          <Text style={styles.title}>Daily Check-In</Text>
          <Text style={styles.subtitle}>How did today go?</Text>

          {/* ── Mood picker ────────────────────────────────────────────── */}
          <Text style={styles.sectionLabel}>Your mood</Text>
          <View style={styles.moodRow}>
            {MOOD_DATA.map((m) => (
              <TouchableOpacity
                key={m.value}
                activeOpacity={0.75}
                style={[styles.moodBtn, mood === m.value && styles.moodBtnActive]}
                onPress={() => setMood(m.value)}
              >
                <Text style={styles.moodEmoji}>{m.emoji}</Text>
                <Text style={[styles.moodLabel, mood === m.value && styles.moodLabelActive]}>
                  {m.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* ── Goal met toggle ────────────────────────────────────────── */}
          <View style={styles.goalRow}>
            <View>
              <Text style={styles.goalLabel}>Challenge goal met today</Text>
              <Text style={styles.goalHint}>
                {goalMet ? 'Great job! Progress +1' : 'No worries — keep going 💪'}
              </Text>
            </View>
            <Switch
              value={goalMet}
              onValueChange={setGoalMet}
              trackColor={{ false: colors.neutral[200], true: colors.primary[400] }}
              thumbColor={goalMet ? colors.primary[600] : colors.neutral[400]}
            />
          </View>

          {/* ── Note ──────────────────────────────────────────────────── */}
          <Text style={styles.sectionLabel}>Reflection (optional)</Text>
          <TextInput
            style={styles.noteInput}
            placeholder="What helped you today? What was hard?"
            placeholderTextColor={colors.text.tertiary}
            value={note}
            onChangeText={setNote}
            multiline
            maxLength={300}
            returnKeyType="done"
            blurOnSubmit
            textAlignVertical="top"
          />

          {/* ── Actions ───────────────────────────────────────────────── */}
          <View style={styles.btnRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelLabel}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
              <Text style={styles.saveLabel}>Save Check-In</Text>
            </TouchableOpacity>
          </View>

          {Platform.OS === 'ios' && <View style={{ height: spacing[4] }} />}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Styles
// ─────────────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  overlay: {
    flex:            1,
    justifyContent:  'flex-end',
    backgroundColor: 'transparent',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    backgroundColor:     colors.surface,
    borderTopLeftRadius:  24,
    borderTopRightRadius: 24,
    paddingHorizontal:   spacing[6],
    paddingTop:          spacing[3],
    paddingBottom:       spacing[6],
    ...shadows.xl,
  },
  handle: {
    width:           40,
    height:          4,
    borderRadius:    2,
    backgroundColor: colors.neutral[300],
    alignSelf:       'center',
    marginBottom:    spacing[4],
  },
  title: {
    fontSize:     fontSize.xl,
    fontWeight:   fontWeight.bold,
    color:        colors.text.primary,
    marginBottom: spacing[1],
  },
  subtitle: {
    fontSize:     fontSize.base,
    color:        colors.text.secondary,
    marginBottom: spacing[5],
  },
  sectionLabel: {
    fontSize:     fontSize.sm,
    fontWeight:   fontWeight.semibold,
    color:        colors.text.secondary,
    marginBottom: spacing[3],
  },

  // Mood
  moodRow: {
    flexDirection:  'row',
    justifyContent: 'space-between',
    marginBottom:   spacing[5],
  },
  moodBtn: {
    alignItems:        'center',
    paddingVertical:   spacing[2.5],
    paddingHorizontal: spacing[2],
    borderRadius:      borderRadius.lg,
    borderWidth:       1.5,
    borderColor:       colors.neutral[200],
    flex:              1,
    marginHorizontal:  spacing[0.5],
  },
  moodBtnActive: {
    borderColor:     colors.primary[400],
    backgroundColor: colors.primary[50],
  },
  moodEmoji: { fontSize: 22 },
  moodLabel: {
    fontSize:   fontSize.xs,
    color:      colors.text.tertiary,
    marginTop:  spacing[1],
    fontWeight: fontWeight.medium,
  },
  moodLabelActive: {
    color: colors.primary[600],
  },

  // Goal
  goalRow: {
    flexDirection:   'row',
    alignItems:      'center',
    justifyContent:  'space-between',
    borderWidth:     1,
    borderColor:     colors.borderLight,
    borderRadius:    borderRadius.lg,
    padding:         spacing[4],
    marginBottom:    spacing[5],
  },
  goalLabel: {
    fontSize:   fontSize.base,
    fontWeight: fontWeight.semibold,
    color:      colors.text.primary,
  },
  goalHint: {
    fontSize:  fontSize.xs,
    color:     colors.text.tertiary,
    marginTop: spacing[0.5],
  },

  // Note
  noteInput: {
    borderWidth:       1.5,
    borderColor:       colors.neutral[200],
    borderRadius:      borderRadius.lg,
    padding:           spacing[4],
    fontSize:          fontSize.base,
    color:             colors.text.primary,
    backgroundColor:   colors.surface,
    minHeight:         80,
    marginBottom:      spacing[5],
    textAlignVertical: 'top',
  },

  // Buttons
  btnRow: {
    flexDirection: 'row',
    gap:           spacing[3],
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
  saveBtn: {
    flex:            2,
    paddingVertical: spacing[3.5],
    borderRadius:    borderRadius.lg,
    backgroundColor: colors.primary[500],
    alignItems:      'center',
    ...shadows.sm,
  },
  saveLabel: {
    fontSize:   fontSize.base,
    fontWeight: fontWeight.bold,
    color:      colors.white,
  },
});
