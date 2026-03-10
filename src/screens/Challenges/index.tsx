/**
 * ChallengesScreen
 *
 * Two sections:
 *   1. Active Challenges — cards for each in-progress challenge
 *   2. Challenge Library — 2-column grid of preset + custom challenge cards
 *
 * Tapping "Start" on a library card calls challengeStore.addChallenge() and
 * optionally blockStore.addRule() for the associated blocking schedule.
 * "Custom Challenge" navigates to ChallengeBuilder (full-screen modal).
 */

import React, { useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Animated, { FadeIn } from 'react-native-reanimated';

import { useChallengeStore } from '../../store/challengeStore';
import { useBlockStore }     from '../../store/blockStore';

import { CHALLENGE_LIBRARY }          from './LIBRARY';
import type { LibraryChallengeSpec }  from './types';
import ActiveChallengeCard  from './components/ActiveChallengeCard';
import LibraryChallengeCard from './components/LibraryChallengeCard';

import type { RootStackParamList } from '../../navigation/types';
import {
  colors, spacing, fontSize, fontWeight, borderRadius, shadows,
} from '../../theme';

// ─────────────────────────────────────────────────────────────────────────────
//  Helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Map templateId → durationDays so ActiveChallengeCard can show days remaining. */
const DURATION_MAP: Record<string, number> = Object.fromEntries(
  CHALLENGE_LIBRARY.map((s) => [s.templateId, s.durationDays]),
);

function durationDaysFor(challengeId: string): number {
  // challengeId has shape `${templateId}_${timestamp}`
  const templateId = challengeId.split('_').slice(0, -1).join('_');
  return DURATION_MAP[templateId] ?? 30;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Empty-state component
// ─────────────────────────────────────────────────────────────────────────────

function EmptyActiveChallenges() {
  return (
    <View style={styles.emptyWrap}>
      <Text style={styles.emptyEmoji}>🌱</Text>
      <Text style={styles.emptyText}>No active challenges yet</Text>
      <Text style={styles.emptyHint}>Pick one from the library below to get started</Text>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Main screen
// ─────────────────────────────────────────────────────────────────────────────

export default function ChallengesScreen() {
  const insets     = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const getActiveChallenges = useChallengeStore((s) => s.getActiveChallenges);
  const addChallenge        = useChallengeStore((s) => s.addChallenge);
  const addRule             = useBlockStore((s) => s.addRule);

  const activeChallenges = getActiveChallenges();

  // Set of templateIds already active (prevents duplicate starts)
  const activeTemplateIds = new Set(
    activeChallenges.map((c) => c.id.split('_').slice(0, -1).join('_')),
  );

  // ── Start a library challenge ──────────────────────────────────────────────

  const handleStart = useCallback((spec: LibraryChallengeSpec) => {
    if (spec.isCustom) return;

    Alert.alert(
      `Start "${spec.title}"?`,
      `${spec.durationDays}-day challenge · ${spec.xpReward} XP on completion`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Start',
          onPress: () => {
            addChallenge({
              id:          spec.templateId,
              title:       spec.title,
              description: spec.description,
              type:        'milestone',
              category:    spec.category,
              target:      spec.target,
              unit:        spec.unit,
              xpReward:    spec.xpReward,
            });

            if (spec.blockSchedule) {
              const { apps, startHour, endHour, blockMode } = spec.blockSchedule;
              const pkgNames: string[] =
                apps === 'social' ? ['instagram', 'tiktok', 'twitter', 'snapchat', 'facebook'] :
                apps === 'all'    ? []    :
                apps;

              addRule({
                label:        spec.title,
                packageNames: pkgNames,
                blockMode,
                days:         [],  // every day
                startHour,
                endHour,
                enabled:      true,
              });
            }
          },
        },
      ],
    );
  }, [addChallenge, addRule]);

  // ── Navigate to builder ────────────────────────────────────────────────────

  const handleCustom = useCallback(() => {
    navigation.navigate('ChallengeBuilder');
  }, [navigation]);

  // ─────────────────────────────────────────────────────────────────────────

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing[4], paddingBottom: insets.bottom + spacing[8] },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <Animated.View entering={FadeIn.duration(300)}>
        <Text style={styles.screenTitle}>Challenges</Text>
        <Text style={styles.screenSub}>Build better habits, one day at a time.</Text>
      </Animated.View>

      {/* ── Active challenges ───────────────────────────────────────────── */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Active</Text>
          {activeChallenges.length > 0 && (
            <View style={styles.countBadge}>
              <Text style={styles.countText}>{activeChallenges.length}</Text>
            </View>
          )}
        </View>

        {activeChallenges.length === 0 ? (
          <EmptyActiveChallenges />
        ) : (
          activeChallenges.map((challenge, i) => (
            <ActiveChallengeCard
              key={challenge.id}
              challenge={challenge}
              durationDays={durationDaysFor(challenge.id)}
              index={i}
            />
          ))
        )}
      </View>

      {/* ── Challenge library ───────────────────────────────────────────── */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Challenge Library</Text>
        <Text style={styles.librarySub}>
          Structured programs to reduce screen time
        </Text>

        <View style={styles.grid}>
          {CHALLENGE_LIBRARY.map((spec, i) => (
            <LibraryChallengeCard
              key={spec.templateId}
              spec={spec}
              index={i}
              alreadyActive={activeTemplateIds.has(spec.templateId)}
              onStart={handleStart}
              onCustom={handleCustom}
            />
          ))}
        </View>
      </View>
    </ScrollView>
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
  content: {
    paddingHorizontal: spacing[5],
  },

  screenTitle: {
    fontSize:     fontSize['2xl'],
    fontWeight:   fontWeight.bold,
    color:        colors.text.primary,
    marginBottom: spacing[1],
  },
  screenSub: {
    fontSize:     fontSize.base,
    color:        colors.text.secondary,
    marginBottom: spacing[5],
  },

  section: {
    marginBottom: spacing[6],
  },
  sectionHeader: {
    flexDirection:  'row',
    alignItems:     'center',
    gap:            spacing[2],
    marginBottom:   spacing[3],
  },
  sectionTitle: {
    fontSize:   fontSize.lg,
    fontWeight: fontWeight.bold,
    color:      colors.text.primary,
  },
  countBadge: {
    width:           22,
    height:          22,
    borderRadius:    11,
    backgroundColor: colors.primary[500],
    alignItems:      'center',
    justifyContent:  'center',
  },
  countText: {
    fontSize:   fontSize.xs,
    fontWeight: fontWeight.bold,
    color:      colors.white,
  },

  librarySub: {
    fontSize:     fontSize.sm,
    color:        colors.text.tertiary,
    marginBottom: spacing[4],
    marginTop:    -spacing[1],
  },

  emptyWrap: {
    alignItems:      'center',
    paddingVertical: spacing[8],
    backgroundColor: colors.surface,
    borderRadius:    borderRadius.xl,
    borderWidth:     1,
    borderColor:     colors.borderLight,
    marginBottom:    spacing[2],
  },
  emptyEmoji: {
    fontSize:     36,
    marginBottom: spacing[2],
  },
  emptyText: {
    fontSize:     fontSize.base,
    fontWeight:   fontWeight.semibold,
    color:        colors.text.primary,
    marginBottom: spacing[1],
  },
  emptyHint: {
    fontSize:  fontSize.sm,
    color:     colors.text.tertiary,
    textAlign: 'center',
    paddingHorizontal: spacing[6],
  },

  grid: {
    flexDirection: 'row',
    flexWrap:      'wrap',
    gap:           spacing[3],
  },
});
