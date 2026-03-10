/**
 * LibraryChallengeCard
 *
 * Grid card for the Challenge Library.
 *
 * Shows: emoji icon, title, description snippet, difficulty badge,
 * duration label, tag chips, and a Start / In Progress / Custom button.
 *
 * "Custom Challenge" card gets a dashed border and opens ChallengeBuilder
 * instead of starting immediately.
 */

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import type { LibraryChallengeSpec } from '../types';
import { DIFFICULTY_COLOR, DIFFICULTY_BG } from '../types';
import {
  colors, spacing, fontSize, fontWeight, borderRadius, shadows,
} from '../../../theme';

// ─────────────────────────────────────────────────────────────────────────────
//  Props
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  spec:        LibraryChallengeSpec;
  index:       number;
  alreadyActive: boolean;
  onStart:     (spec: LibraryChallengeSpec) => void;
  onCustom:    () => void;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Component
// ─────────────────────────────────────────────────────────────────────────────

export default function LibraryChallengeCard({
  spec,
  index,
  alreadyActive,
  onStart,
  onCustom,
}: Props) {
  const isCustom = Boolean(spec.isCustom);

  const handlePress = () => {
    if (alreadyActive) return;
    if (isCustom) {
      onCustom();
    } else {
      onStart(spec);
    }
  };

  return (
    <Animated.View
      entering={FadeInDown.delay(index * 60).springify().damping(16)}
      style={[styles.card, isCustom && styles.cardCustom]}
    >
      {/* Emoji icon */}
      <View style={styles.iconWrap}>
        <Text style={styles.emoji}>{spec.emoji}</Text>
      </View>

      {/* Difficulty badge */}
      <View style={[
        styles.diffBadge,
        { backgroundColor: DIFFICULTY_BG[spec.difficulty] },
      ]}>
        <Text style={[styles.diffText, { color: DIFFICULTY_COLOR[spec.difficulty] }]}>
          {spec.difficulty}
        </Text>
      </View>

      {/* Title */}
      <Text style={styles.title}>{spec.title}</Text>

      {/* Duration */}
      <Text style={styles.duration}>
        {isCustom ? 'You decide' : `${spec.durationDays} days · ${spec.xpReward} XP`}
      </Text>

      {/* Description */}
      <Text style={styles.desc} numberOfLines={3}>{spec.longDesc}</Text>

      {/* Tag chips */}
      <View style={styles.tagRow}>
        {spec.tags.slice(0, 3).map((tag) => (
          <View key={tag} style={styles.tag}>
            <Text style={styles.tagText}>{tag}</Text>
          </View>
        ))}
      </View>

      {/* CTA */}
      <TouchableOpacity
        style={[
          styles.btn,
          alreadyActive && styles.btnDone,
          isCustom      && styles.btnCustom,
        ]}
        activeOpacity={0.75}
        onPress={handlePress}
        disabled={alreadyActive}
      >
        <Text style={[
          styles.btnLabel,
          alreadyActive && styles.btnLabelDone,
          isCustom      && styles.btnLabelCustom,
        ]}>
          {alreadyActive ? 'In Progress' : isCustom ? 'Build Challenge' : 'Start'}
        </Text>
      </TouchableOpacity>
    </Animated.View>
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
    width:           '48%',
    ...shadows.sm,
  },
  cardCustom: {
    borderWidth:  1.5,
    borderColor:  colors.primary[200],
    borderStyle:  'dashed',
    ...shadows.none,
  } as any,

  iconWrap: {
    width:           44,
    height:          44,
    borderRadius:    borderRadius.lg,
    backgroundColor: colors.primary[50],
    alignItems:      'center',
    justifyContent:  'center',
    marginBottom:    spacing[2],
  },
  emoji: { fontSize: 22 },

  diffBadge: {
    alignSelf:         'flex-start',
    paddingHorizontal: spacing[2],
    paddingVertical:   2,
    borderRadius:      borderRadius.full,
    marginBottom:      spacing[2],
  },
  diffText: {
    fontSize:   fontSize.xs,
    fontWeight: fontWeight.bold,
  },

  title: {
    fontSize:     fontSize.sm,
    fontWeight:   fontWeight.bold,
    color:        colors.text.primary,
    marginBottom: spacing[1],
  },
  duration: {
    fontSize:     fontSize.xs,
    color:        colors.text.tertiary,
    marginBottom: spacing[2],
  },
  desc: {
    fontSize:     fontSize.xs,
    color:        colors.text.secondary,
    lineHeight:   fontSize.xs * 1.6,
    marginBottom: spacing[3],
  },

  tagRow: {
    flexDirection: 'row',
    flexWrap:      'wrap',
    gap:           spacing[1],
    marginBottom:  spacing[3],
  },
  tag: {
    paddingHorizontal: spacing[1.5],
    paddingVertical:   2,
    borderRadius:      borderRadius.full,
    backgroundColor:   colors.neutral[100],
  },
  tagText: {
    fontSize:   9,
    color:      colors.text.tertiary,
    fontWeight: fontWeight.medium,
  },

  btn: {
    paddingVertical: spacing[2.5],
    borderRadius:    borderRadius.lg,
    backgroundColor: colors.primary[500],
    alignItems:      'center',
  },
  btnDone: {
    backgroundColor: colors.neutral[100],
  },
  btnCustom: {
    backgroundColor: 'transparent',
    borderWidth:     1.5,
    borderColor:     colors.primary[400],
  },
  btnLabel: {
    fontSize:   fontSize.sm,
    fontWeight: fontWeight.bold,
    color:      colors.white,
  },
  btnLabelDone: {
    color: colors.text.tertiary,
  },
  btnLabelCustom: {
    color: colors.primary[500],
  },
});
