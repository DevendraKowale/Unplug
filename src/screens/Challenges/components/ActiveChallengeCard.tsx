/**
 * ActiveChallengeCard
 *
 * Shows one active challenge: title, progress bar, day counter,
 * "Check In" button (opens CheckInModal).
 */

import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useChallengeStore } from '../../../store/challengeStore';
import type { Challenge } from '../../../store/challengeStore';
import { mindfulPromptService } from '../../../services/mindfulPromptService';
import type { RootStackParamList } from '../../../navigation/types';
import CheckInModal from './CheckInModal';
import {
  colors, spacing, fontSize, fontWeight, borderRadius, shadows,
} from '../../../theme';

/** Challenges with 30+ days get a grounding exercise before the check-in modal. */
const LONG_CHALLENGE_DAYS = 30;

// ─────────────────────────────────────────────────────────────────────────────
//  Helpers
// ─────────────────────────────────────────────────────────────────────────────

function daysRemaining(startedAt: string, durationDays: number): number {
  const start   = new Date(startedAt).getTime();
  const elapsed = Math.floor((Date.now() - start) / 86_400_000);
  return Math.max(0, durationDays - elapsed);
}

// ─────────────────────────────────────────────────────────────────────────────
//  Progress bar
// ─────────────────────────────────────────────────────────────────────────────

function ProgressBar({ pct }: { pct: number }) {
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${Math.min(pct * 100, 100)}%` }]} />
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Props
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  challenge:    Challenge;
  durationDays: number;   // passed in from library spec (or default 30)
  index:        number;   // for stagger
}

// ─────────────────────────────────────────────────────────────────────────────
//  Component
// ─────────────────────────────────────────────────────────────────────────────

export default function ActiveChallengeCard({ challenge, durationDays, index }: Props) {
  const [checkInOpen, setCheckInOpen] = useState(false);
  const getTodayCheckIn = useChallengeStore((s) => s.getTodayCheckIn);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const openCheckIn = () => setCheckInOpen(true);

  const pct           = challenge.target > 0 ? challenge.progress / challenge.target : 0;
  const remaining     = daysRemaining(challenge.startedAt, durationDays);
  const checkedInToday = Boolean(getTodayCheckIn()?.completed);

  return (
    <>
      <Animated.View
        entering={FadeInDown.delay(index * 80).springify().damping(18)}
        style={styles.card}
      >
        {/* Title row */}
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={1}>{challenge.title}</Text>
          <View style={[styles.daysBadge, remaining <= 2 && styles.daysBadgeUrgent]}>
            <Text style={[styles.daysText, remaining <= 2 && styles.daysTextUrgent]}>
              {remaining}d left
            </Text>
          </View>
        </View>

        {/* Description */}
        <Text style={styles.desc} numberOfLines={2}>{challenge.description}</Text>

        {/* Progress bar + fraction */}
        <View style={styles.progressRow}>
          <ProgressBar pct={pct} />
          <Text style={styles.fraction}>
            {challenge.progress}/{challenge.target} {challenge.unit}
          </Text>
        </View>

        {/* Actions */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[styles.checkInBtn, checkedInToday && styles.checkInBtnDone]}
            activeOpacity={0.75}
            onPress={() => {
                if (durationDays >= LONG_CHALLENGE_DAYS) {
                  // Show grounding exercise before the check-in modal for long challenges
                  mindfulPromptService.setPendingAction(openCheckIn);
                  navigation.navigate('MindfulPrompt', { trigger: 'checkIn' });
                } else {
                  openCheckIn();
                }
              }}
          >
            <Text style={[styles.checkInLabel, checkedInToday && styles.checkInLabelDone]}>
              {checkedInToday ? '✓ Checked In' : 'Check In'}
            </Text>
          </TouchableOpacity>
        </View>
      </Animated.View>

      <CheckInModal
        visible={checkInOpen}
        challengeId={challenge.id}
        onClose={() => setCheckInOpen(false)}
      />
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Styles
// ─────────────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius:    borderRadius.xl,
    padding:         spacing[4],
    marginBottom:    spacing[3],
    ...shadows.md,
  },

  titleRow: {
    flexDirection:  'row',
    alignItems:     'center',
    justifyContent: 'space-between',
    marginBottom:   spacing[1],
    gap:            spacing[2],
  },
  title: {
    flex:       1,
    fontSize:   fontSize.base,
    fontWeight: fontWeight.bold,
    color:      colors.text.primary,
  },

  daysBadge: {
    paddingHorizontal: spacing[2],
    paddingVertical:   spacing[0.5],
    borderRadius:      borderRadius.full,
    backgroundColor:   colors.primary[50],
    flexShrink:        0,
  },
  daysBadgeUrgent: {
    backgroundColor: '#FEF0EE',
  },
  daysText: {
    fontSize:   fontSize.xs,
    fontWeight: fontWeight.semibold,
    color:      colors.primary[600],
  },
  daysTextUrgent: {
    color: '#E76F51',
  },

  desc: {
    fontSize:     fontSize.sm,
    color:        colors.text.secondary,
    marginBottom: spacing[3],
    lineHeight:   fontSize.sm * 1.5,
  },

  progressRow: {
    flexDirection:  'row',
    alignItems:     'center',
    gap:            spacing[3],
    marginBottom:   spacing[3],
  },
  track: {
    flex:            1,
    height:          6,
    borderRadius:    borderRadius.full,
    backgroundColor: colors.primary[100],
    overflow:        'hidden',
  },
  fill: {
    height:          '100%',
    borderRadius:    borderRadius.full,
    backgroundColor: colors.primary[500],
  },
  fraction: {
    fontSize:  fontSize.xs,
    color:     colors.text.tertiary,
    flexShrink: 0,
    minWidth:  60,
    textAlign: 'right',
  },

  actionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  checkInBtn: {
    paddingHorizontal: spacing[4],
    paddingVertical:   spacing[2],
    borderRadius:      borderRadius.lg,
    backgroundColor:   colors.primary[500],
  },
  checkInBtnDone: {
    backgroundColor: colors.primary[50],
  },
  checkInLabel: {
    fontSize:   fontSize.sm,
    fontWeight: fontWeight.semibold,
    color:      colors.white,
  },
  checkInLabelDone: {
    color: colors.primary[600],
  },
});
