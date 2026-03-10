/**
 * ProfileScreen
 *
 * Shows the user's:
 *   • Avatar initials + display name
 *   • Level name, animated XP ring, progress to next level
 *   • Stats row: total offline hours · current streak · longest streak
 *   • Badge grid: 6 badges — full color if earned, greyed if not
 *   • Link to Settings
 */

import React, { useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import Animated, {
  FadeInDown,
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation }     from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useUserStore, LEVEL_NAMES, xpToLevel, xpIntoCurrentLevel, xpForNextLevel } from '../../store/userStore';
import { useBlockStore }     from '../../store/blockStore';
import { useChallengeStore } from '../../store/challengeStore';

import { BADGES }            from './badges';
import type { RootStackParamList } from '../../navigation/types';
import {
  colors, spacing, fontSize, fontWeight, borderRadius, shadows,
} from '../../theme';

// ─────────────────────────────────────────────────────────────────────────────
//  XP ring (two-semicircle technique, Reanimated)
// ─────────────────────────────────────────────────────────────────────────────

const RING_SIZE  = 120;
const RING_THICK = 10;

interface XpRingProps {
  progress: number; // 0–1
  level:    number;
  xp:       number;
}

function XpRing({ progress, level, xp }: XpRingProps) {
  const rotation = useSharedValue(0);

  useEffect(() => {
    rotation.value = 0;
    rotation.value = withTiming(progress, {
      duration: 900,
      easing:   Easing.out(Easing.cubic),
    });
  }, [progress]);

  // Left half: always green (fills 0–180deg)
  // Right half: fills second 180deg
  const rightDeg = useAnimatedStyle(() => {
    const deg = Math.min(rotation.value, 0.5) * 360;
    return { transform: [{ rotate: `${deg}deg` }] };
  });
  const leftDeg = useAnimatedStyle(() => {
    const deg = Math.max(0, (rotation.value - 0.5) * 360);
    return { transform: [{ rotate: `${deg}deg` }] };
  });

  const HALF   = RING_SIZE / 2;
  const INSET  = RING_THICK;

  return (
    <View style={styles.ringOuter}>
      {/* Track */}
      <View style={[styles.ringTrack, { width: RING_SIZE, height: RING_SIZE, borderRadius: HALF }]} />

      {/* Right half clip */}
      <View style={[styles.ringHalfClip, { width: HALF, height: RING_SIZE, left: HALF }]}>
        <Animated.View
          style={[styles.ringHalfCircle, {
            width:  RING_SIZE,
            height: RING_SIZE,
            borderRadius: HALF,
            left:   -HALF,
          }, rightDeg]}
        />
      </View>

      {/* Left half clip */}
      <View style={[styles.ringHalfClip, { width: HALF, height: RING_SIZE, left: 0 }]}>
        <Animated.View
          style={[styles.ringHalfCircle, {
            width:  RING_SIZE,
            height: RING_SIZE,
            borderRadius: HALF,
            left:   0,
          }, leftDeg]}
        />
      </View>

      {/* Center hole + text */}
      <View style={[styles.ringCenter, {
        width:        RING_SIZE - INSET * 2,
        height:       RING_SIZE - INSET * 2,
        borderRadius: (RING_SIZE - INSET * 2) / 2,
        top:          INSET,
        left:         INSET,
      }]}>
        <Text style={styles.ringLevel}>Lv {level}</Text>
        <Text style={styles.ringXp}>{xp} XP</Text>
      </View>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Stats pill
// ─────────────────────────────────────────────────────────────────────────────

function StatPill({ value, label, emoji }: { value: string; label: string; emoji: string }) {
  return (
    <View style={styles.statPill}>
      <Text style={styles.statEmoji}>{emoji}</Text>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Badge card
// ─────────────────────────────────────────────────────────────────────────────

function BadgeCard({
  emoji, title, desc, color, earned, index,
}: { emoji: string; title: string; desc: string; color: string; earned: boolean; index: number }) {
  return (
    <Animated.View
      entering={FadeInDown.delay(index * 60).springify().damping(16)}
      style={[styles.badgeCard, !earned && styles.badgeCardUnearned]}
    >
      <View style={[styles.badgeIconWrap, { backgroundColor: earned ? color + '22' : colors.neutral[100] }]}>
        <Text style={[styles.badgeEmoji, !earned && styles.badgeEmojiUnearned]}>{emoji}</Text>
      </View>
      <Text style={[styles.badgeTitle, !earned && styles.badgeTitleUnearned]}>{title}</Text>
      <Text style={styles.badgeDesc} numberOfLines={2}>{desc}</Text>
      {earned && (
        <View style={[styles.earnedDot, { backgroundColor: color }]} />
      )}
    </Animated.View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Main screen
// ─────────────────────────────────────────────────────────────────────────────

export default function ProfileScreen() {
  const insets     = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  // ── Store data ─────────────────────────────────────────────────────────────
  const displayName        = useUserStore((s) => s.displayName);
  const xp                 = useUserStore((s) => s.xp);
  const streak             = useUserStore((s) => s.streak);

  const getTotalFocusMs    = useBlockStore((s) => s.getTotalFocusMs);
  const getSessionHistory  = useBlockStore((s) => s.getSessionHistory);
  const completedCount     = useBlockStore((s) => s.getCompletedCount)();
  const completedChallenges = useChallengeStore((s) => s.completedHistory.length);

  // ── Derived ────────────────────────────────────────────────────────────────
  const level        = xpToLevel(xp);
  const levelName    = LEVEL_NAMES[level - 1] ?? 'UnPlugged ✦';
  const xpInto       = xpIntoCurrentLevel(xp);
  const xpNeeded     = xpForNextLevel(xp);
  const levelPct     = xpNeeded > 0 ? xpInto / xpNeeded : 1;

  const totalMs      = getTotalFocusMs();
  const offlineHours = (totalMs / 3_600_000).toFixed(1);
  const sessions     = getSessionHistory();

  // ── Badge evaluation ───────────────────────────────────────────────────────
  const badgeArgs = { sessions, totalFocusMs: totalMs, streak, completedChallenges };

  // ── Initials avatar ───────────────────────────────────────────────────────
  const initials = displayName
    ? displayName.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()
    : '?';

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing[4], paddingBottom: insets.bottom + spacing[8] },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* ── Header row ───────────────────────────────────────────────────── */}
      <Animated.View entering={FadeInDown.duration(300)} style={styles.headerRow}>
        <View>
          <Text style={styles.screenTitle}>Profile</Text>
          {displayName ? (
            <Text style={styles.screenSub}>Welcome back, {displayName.split(' ')[0]}</Text>
          ) : null}
        </View>
        <TouchableOpacity
          style={styles.settingsBtn}
          onPress={() => navigation.navigate('Settings')}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={styles.settingsIcon}>⚙️</Text>
        </TouchableOpacity>
      </Animated.View>

      {/* ── Hero card: avatar + XP ring + level ──────────────────────────── */}
      <Animated.View entering={FadeInDown.delay(60).springify().damping(18)} style={styles.heroCard}>
        {/* Avatar */}
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>

        {/* Name + level name */}
        <Text style={styles.heroName}>{displayName || 'Your Profile'}</Text>
        <View style={styles.levelBadge}>
          <Text style={styles.levelBadgeText}>{levelName}</Text>
        </View>

        {/* XP ring */}
        <XpRing progress={levelPct} level={level} xp={xp} />

        {/* XP progress label */}
        <Text style={styles.xpProgress}>
          {xpInto} / {xpNeeded} XP to next level
        </Text>
      </Animated.View>

      {/* ── Stats row ────────────────────────────────────────────────────── */}
      <Animated.View entering={FadeInDown.delay(120).springify().damping(18)} style={styles.statsRow}>
        <StatPill
          emoji="⏱️"
          value={offlineHours + 'h'}
          label="Offline total"
        />
        <View style={styles.statDivider} />
        <StatPill
          emoji="🔥"
          value={String(streak.current)}
          label="Day streak"
        />
        <View style={styles.statDivider} />
        <StatPill
          emoji="🏅"
          value={String(streak.longest)}
          label="Best streak"
        />
      </Animated.View>

      {/* ── Badges ───────────────────────────────────────────────────────── */}
      <Animated.View entering={FadeInDown.delay(180).springify().damping(18)}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Badges</Text>
          <Text style={styles.sectionSub}>
            {BADGES.filter((b) => b.earned(badgeArgs)).length}/{BADGES.length} earned
          </Text>
        </View>

        <View style={styles.badgeGrid}>
          {BADGES.map((badge, i) => (
            <BadgeCard
              key={badge.id}
              emoji={badge.emoji}
              title={badge.title}
              desc={badge.desc}
              color={badge.color}
              earned={badge.earned(badgeArgs)}
              index={i}
            />
          ))}
        </View>
      </Animated.View>

      {/* ── Settings link ────────────────────────────────────────────────── */}
      <Animated.View entering={FadeInDown.delay(240).springify().damping(18)}>
        <TouchableOpacity
          style={styles.settingsLink}
          activeOpacity={0.75}
          onPress={() => navigation.navigate('Settings')}
        >
          <Text style={styles.settingsLinkEmoji}>⚙️</Text>
          <Text style={styles.settingsLinkLabel}>App Settings</Text>
          <Text style={styles.settingsLinkChevron}>›</Text>
        </TouchableOpacity>
      </Animated.View>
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

  // Header
  headerRow: {
    flexDirection:   'row',
    alignItems:      'center',
    justifyContent:  'space-between',
    marginBottom:    spacing[5],
  },
  screenTitle: {
    fontSize:   fontSize['2xl'],
    fontWeight: fontWeight.bold,
    color:      colors.text.primary,
  },
  screenSub: {
    fontSize:  fontSize.sm,
    color:     colors.text.secondary,
    marginTop: spacing[0.5],
  },
  settingsBtn: {
    width:           40,
    height:          40,
    borderRadius:    20,
    backgroundColor: colors.surface,
    alignItems:      'center',
    justifyContent:  'center',
    ...shadows.sm,
  },
  settingsIcon: { fontSize: 18 },

  // Hero card
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius:    borderRadius['2xl'],
    padding:         spacing[6],
    alignItems:      'center',
    marginBottom:    spacing[4],
    ...shadows.md,
  },
  avatar: {
    width:           64,
    height:          64,
    borderRadius:    32,
    backgroundColor: colors.primary[500],
    alignItems:      'center',
    justifyContent:  'center',
    marginBottom:    spacing[3],
  },
  avatarText: {
    fontSize:   fontSize.xl,
    fontWeight: fontWeight.bold,
    color:      colors.white,
  },
  heroName: {
    fontSize:     fontSize.lg,
    fontWeight:   fontWeight.bold,
    color:        colors.text.primary,
    marginBottom: spacing[2],
  },
  levelBadge: {
    paddingHorizontal: spacing[3],
    paddingVertical:   spacing[1],
    borderRadius:      borderRadius.full,
    backgroundColor:   colors.primary[50],
    marginBottom:      spacing[5],
  },
  levelBadgeText: {
    fontSize:   fontSize.sm,
    fontWeight: fontWeight.semibold,
    color:      colors.primary[600],
  },

  xpProgress: {
    fontSize:  fontSize.xs,
    color:     colors.text.tertiary,
    marginTop: spacing[3],
  },

  // XP ring
  ringOuter: {
    width:    RING_SIZE,
    height:   RING_SIZE,
    position: 'relative',
  },
  ringTrack: {
    position:        'absolute',
    backgroundColor: colors.primary[100],
  },
  ringHalfClip: {
    position: 'absolute',
    top:      0,
    overflow: 'hidden',
  },
  ringHalfCircle: {
    position:        'absolute',
    top:             0,
    backgroundColor: colors.primary[500],
  },
  ringCenter: {
    position:        'absolute',
    backgroundColor: colors.surface,
    alignItems:      'center',
    justifyContent:  'center',
  },
  ringLevel: {
    fontSize:   fontSize.md,
    fontWeight: fontWeight.bold,
    color:      colors.text.primary,
  },
  ringXp: {
    fontSize:  fontSize.xs,
    color:     colors.text.tertiary,
    marginTop: 2,
  },

  // Stats row
  statsRow: {
    flexDirection:   'row',
    backgroundColor: colors.surface,
    borderRadius:    borderRadius.xl,
    paddingVertical: spacing[4],
    marginBottom:    spacing[5],
    ...shadows.sm,
  },
  statPill: {
    flex:       1,
    alignItems: 'center',
    gap:        spacing[1],
  },
  statEmoji: { fontSize: 20 },
  statValue: {
    fontSize:   fontSize.lg,
    fontWeight: fontWeight.bold,
    color:      colors.text.primary,
  },
  statLabel: {
    fontSize: fontSize.xs,
    color:    colors.text.tertiary,
  },
  statDivider: {
    width:           1,
    backgroundColor: colors.borderLight,
    marginVertical:  spacing[2],
  },

  // Badge grid
  sectionHeader: {
    flexDirection:   'row',
    alignItems:      'center',
    justifyContent:  'space-between',
    marginBottom:    spacing[3],
  },
  sectionTitle: {
    fontSize:   fontSize.lg,
    fontWeight: fontWeight.bold,
    color:      colors.text.primary,
  },
  sectionSub: {
    fontSize:  fontSize.sm,
    color:     colors.text.tertiary,
    fontWeight: fontWeight.medium,
  },

  badgeGrid: {
    flexDirection:  'row',
    flexWrap:       'wrap',
    gap:            spacing[3],
    marginBottom:   spacing[5],
  },
  badgeCard: {
    width:           '47%',
    backgroundColor: colors.surface,
    borderRadius:    borderRadius.xl,
    padding:         spacing[3],
    ...shadows.sm,
  },
  badgeCardUnearned: {
    backgroundColor: colors.neutral[50],
    ...shadows.none,
    borderWidth:     1,
    borderColor:     colors.borderLight,
  },
  badgeIconWrap: {
    width:          44,
    height:         44,
    borderRadius:   borderRadius.lg,
    alignItems:     'center',
    justifyContent: 'center',
    marginBottom:   spacing[2],
  },
  badgeEmoji: { fontSize: 22 },
  badgeEmojiUnearned: { opacity: 0.35 },
  badgeTitle: {
    fontSize:     fontSize.sm,
    fontWeight:   fontWeight.bold,
    color:        colors.text.primary,
    marginBottom: spacing[0.5],
  },
  badgeTitleUnearned: { color: colors.text.tertiary },
  badgeDesc: {
    fontSize:  fontSize.xs,
    color:     colors.text.tertiary,
    lineHeight: fontSize.xs * 1.5,
  },
  earnedDot: {
    position:     'absolute',
    top:          spacing[3],
    right:        spacing[3],
    width:        8,
    height:       8,
    borderRadius: 4,
  },

  // Settings link
  settingsLink: {
    flexDirection:   'row',
    alignItems:      'center',
    backgroundColor: colors.surface,
    borderRadius:    borderRadius.xl,
    padding:         spacing[4],
    gap:             spacing[3],
    ...shadows.sm,
  },
  settingsLinkEmoji: { fontSize: 20 },
  settingsLinkLabel: {
    flex:       1,
    fontSize:   fontSize.base,
    fontWeight: fontWeight.semibold,
    color:      colors.text.primary,
  },
  settingsLinkChevron: {
    fontSize:   fontSize.xl,
    color:      colors.text.tertiary,
    fontWeight: fontWeight.light,
  },
});
