/**
 * OfflineActivitiesScreen
 *
 * Curated library of 40 offline activities.
 *
 * Features
 * ────────
 *  • Filter by time available (5 min → 2 hr+) and category
 *  • "Surprise me" — animated random pick highlighted at top
 *  • Favourite toggle per activity (persisted via activitiesStore)
 *  • Auto-shown as a full-screen modal when a gentle block fires
 *    (see RootNavigator — subscribes to blockingStore.overlay)
 */

import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets }    from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp }               from '@react-navigation/native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  Layout,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { useActivitiesStore } from '../../store/activitiesStore';
import rawActivities          from '../../data/activities.json';
import type { RootStackParamList } from '../../navigation/types';
import {
  colors, spacing, fontSize, fontWeight, borderRadius, shadows,
} from '../../theme';

// ─────────────────────────────────────────────────────────────────────────────
//  Types
// ─────────────────────────────────────────────────────────────────────────────

type TimeFilter     = '5min' | '15min' | '30min' | '1hr' | '2hr+';
type CategoryFilter = 'creative' | 'physical' | 'social' | 'mindfulness' | 'learning';

interface Activity {
  id:           string;
  title:        string;
  description:  string;
  timeRequired: TimeFilter;
  category:     CategoryFilter;
  emoji:        string;
}

const ACTIVITIES = rawActivities as Activity[];

// ─────────────────────────────────────────────────────────────────────────────
//  Constants
// ─────────────────────────────────────────────────────────────────────────────

const TIME_FILTERS: { label: string; value: TimeFilter }[] = [
  { label: '5 min',  value: '5min'  },
  { label: '15 min', value: '15min' },
  { label: '30 min', value: '30min' },
  { label: '1 hour', value: '1hr'   },
  { label: '2 hr+',  value: '2hr+'  },
];

const CATEGORY_FILTERS: { label: string; value: CategoryFilter; emoji: string }[] = [
  { label: 'Creative',    value: 'creative',    emoji: '🎨' },
  { label: 'Physical',    value: 'physical',    emoji: '🏃' },
  { label: 'Social',      value: 'social',      emoji: '🤝' },
  { label: 'Mindfulness', value: 'mindfulness', emoji: '🧘' },
  { label: 'Learning',    value: 'learning',    emoji: '📚' },
];

const CATEGORY_COLOR: Record<CategoryFilter, string> = {
  creative:    '#E9C46A',
  physical:    '#52B788',
  social:      '#457B9D',
  mindfulness: '#9B72AA',
  learning:    '#3D9970',
};

const CATEGORY_BG: Record<CategoryFilter, string> = {
  creative:    '#FEF8E7',
  physical:    '#EAF7F0',
  social:      '#EAF2F8',
  mindfulness: '#F5EEF8',
  learning:    '#E8F6F0',
};

// ─────────────────────────────────────────────────────────────────────────────
//  SurpriseCard
// ─────────────────────────────────────────────────────────────────────────────

function SurpriseCard({
  activity,
  isFav,
  onToggleFav,
}: {
  activity: Activity;
  isFav:    boolean;
  onToggleFav: () => void;
}) {
  return (
    <Animated.View
      entering={FadeInDown.duration(350).springify()}
      exiting={FadeOut.duration(200)}
      style={[styles.surpriseCard, { borderColor: CATEGORY_COLOR[activity.category] }]}
    >
      <View style={styles.surpriseHeader}>
        <Text style={styles.surpriseLabel}>✨ Surprise pick</Text>
        <Pressable onPress={onToggleFav} hitSlop={8}>
          <Text style={styles.favIcon}>{isFav ? '❤️' : '🤍'}</Text>
        </Pressable>
      </View>

      <Text style={styles.surpriseEmoji}>{activity.emoji}</Text>
      <Text style={styles.surpriseTitle}>{activity.title}</Text>
      <Text style={styles.surpriseDesc}>{activity.description}</Text>

      <View style={styles.surpriseMeta}>
        <View style={[styles.timeBadge, { backgroundColor: CATEGORY_BG[activity.category] }]}>
          <Text style={[styles.timeBadgeText, { color: CATEGORY_COLOR[activity.category] }]}>
            {TIME_FILTERS.find((t) => t.value === activity.timeRequired)?.label ?? activity.timeRequired}
          </Text>
        </View>
        <View style={[styles.catBadge, { backgroundColor: CATEGORY_BG[activity.category] }]}>
          <Text style={[styles.catBadgeText, { color: CATEGORY_COLOR[activity.category] }]}>
            {activity.category}
          </Text>
        </View>
      </View>
    </Animated.View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  ActivityCard
// ─────────────────────────────────────────────────────────────────────────────

function ActivityCard({
  activity,
  isFav,
  onToggleFav,
}: {
  activity:    Activity;
  isFav:       boolean;
  onToggleFav: () => void;
}) {
  return (
    <Animated.View
      entering={FadeInDown.duration(300)}
      layout={Layout.springify()}
      style={[styles.card, isFav && styles.cardFav]}
    >
      <View style={styles.cardLeft}>
        <Text style={styles.cardEmoji}>{activity.emoji}</Text>
      </View>

      <View style={styles.cardBody}>
        <Text style={styles.cardTitle}>{activity.title}</Text>
        <Text style={styles.cardDesc} numberOfLines={2}>{activity.description}</Text>

        <View style={styles.cardMeta}>
          <View style={[styles.timeBadge, { backgroundColor: CATEGORY_BG[activity.category] }]}>
            <Text style={[styles.timeBadgeText, { color: CATEGORY_COLOR[activity.category] }]}>
              {TIME_FILTERS.find((t) => t.value === activity.timeRequired)?.label ?? activity.timeRequired}
            </Text>
          </View>
          <View style={[styles.catBadge, { backgroundColor: CATEGORY_BG[activity.category] }]}>
            <Text style={[styles.catBadgeText, { color: CATEGORY_COLOR[activity.category] }]}>
              {activity.category}
            </Text>
          </View>
        </View>
      </View>

      <Pressable onPress={onToggleFav} hitSlop={8} style={styles.cardFavBtn}>
        <Text style={styles.favIcon}>{isFav ? '❤️' : '🤍'}</Text>
      </Pressable>
    </Animated.View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  FilterPill
// ─────────────────────────────────────────────────────────────────────────────

function FilterPill({
  label,
  active,
  onPress,
  emoji,
}: {
  label:   string;
  active:  boolean;
  onPress: () => void;
  emoji?:  string;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={[styles.pill, active && styles.pillActive]}
    >
      {emoji ? <Text style={styles.pillEmoji}>{emoji}</Text> : null}
      <Text style={[styles.pillText, active && styles.pillTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Main screen
// ─────────────────────────────────────────────────────────────────────────────

export default function OfflineActivitiesScreen() {
  const insets     = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route      = useRoute<RouteProp<RootStackParamList, 'OfflineActivities'>>();

  const blockedAppName = route.params?.blockedAppName;

  const favouriteIds   = useActivitiesStore((s) => s.favouriteIds);
  const toggleFavourite = useActivitiesStore((s) => s.toggleFavourite);

  const [activeTime, setActiveTime]         = useState<TimeFilter | null>(null);
  const [activeCategory, setActiveCategory] = useState<CategoryFilter | null>(null);
  const [surpriseActivity, setSurpriseActivity] = useState<Activity | null>(null);

  // Shake animation for the "Surprise me" button
  const shakeX = useSharedValue(0);
  const surpriseBtnStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  // ── Filtering ─────────────────────────────────────────────────────────────

  const filtered = useMemo(() => {
    let list = ACTIVITIES.filter((a) => {
      if (activeTime     && a.timeRequired !== activeTime)     return false;
      if (activeCategory && a.category     !== activeCategory) return false;
      return true;
    });

    // Float favourites to the top
    const favs     = list.filter((a) => favouriteIds.includes(a.id));
    const nonFavs  = list.filter((a) => !favouriteIds.includes(a.id));
    return [...favs, ...nonFavs];
  }, [activeTime, activeCategory, favouriteIds]);

  // ── Surprise me ───────────────────────────────────────────────────────────

  const handleSurprise = useCallback(() => {
    const pool = filtered.length > 0 ? filtered : ACTIVITIES;
    // Exclude the current surprise to prevent the same pick twice
    const candidates = pool.filter((a) => a.id !== surpriseActivity?.id);
    const pick = candidates[Math.floor(Math.random() * candidates.length)];

    if (pick) {
      setSurpriseActivity(pick);
    } else {
      // Shake the button when nothing new to show
      shakeX.value = withSequence(
        withTiming(-6, { duration: 60 }),
        withTiming( 6, { duration: 60 }),
        withTiming(-4, { duration: 60 }),
        withTiming( 4, { duration: 60 }),
        withTiming( 0, { duration: 60 }),
      );
    }
  }, [filtered, surpriseActivity, shakeX]);

  // ── Render ────────────────────────────────────────────────────────────────

  const ListHeader = useMemo(() => (
    <View>
      {/* Context banner (shown when triggered by a gentle block) */}
      {blockedAppName ? (
        <Animated.View entering={FadeIn.duration(400)} style={styles.contextBanner}>
          <Text style={styles.contextText}>
            Instead of <Text style={styles.contextApp}>{blockedAppName}</Text>, how about…
          </Text>
        </Animated.View>
      ) : null}

      {/* Surprise me */}
      <Animated.View style={[styles.surpriseBtnWrap, surpriseBtnStyle]}>
        <TouchableOpacity
          style={styles.surpriseBtn}
          onPress={handleSurprise}
          activeOpacity={0.85}
        >
          <Text style={styles.surpriseBtnIcon}>🎲</Text>
          <Text style={styles.surpriseBtnText}>Surprise me</Text>
        </TouchableOpacity>
      </Animated.View>

      {/* Surprise result */}
      {surpriseActivity ? (
        <SurpriseCard
          activity={surpriseActivity}
          isFav={favouriteIds.includes(surpriseActivity.id)}
          onToggleFav={() => toggleFavourite(surpriseActivity.id)}
        />
      ) : null}

      {/* ── Filters ── */}
      <Text style={styles.filterLabel}>Time available</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.pillRow}
      >
        {TIME_FILTERS.map((t) => (
          <FilterPill
            key={t.value}
            label={t.label}
            active={activeTime === t.value}
            onPress={() => setActiveTime((prev) => (prev === t.value ? null : t.value))}
          />
        ))}
      </ScrollView>

      <Text style={styles.filterLabel}>Category</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.pillRow}
      >
        {CATEGORY_FILTERS.map((c) => (
          <FilterPill
            key={c.value}
            label={c.label}
            emoji={c.emoji}
            active={activeCategory === c.value}
            onPress={() => setActiveCategory((prev) => (prev === c.value ? null : c.value))}
          />
        ))}
      </ScrollView>

      {/* Result count */}
      <View style={styles.countRow}>
        <Text style={styles.countText}>
          {filtered.length} {filtered.length === 1 ? 'activity' : 'activities'}
          {favouriteIds.length > 0
            ? ` · ${favouriteIds.filter((id) => filtered.some((a) => a.id === id)).length} saved`
            : ''}
        </Text>
        {(activeTime || activeCategory) ? (
          <TouchableOpacity
            onPress={() => { setActiveTime(null); setActiveCategory(null); }}
            hitSlop={8}
          >
            <Text style={styles.clearText}>Clear filters</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [
    blockedAppName,
    surpriseActivity,
    surpriseBtnStyle,
    favouriteIds,
    activeTime,
    activeCategory,
    filtered.length,
    handleSurprise,
  ]);

  const EmptyState = (
    <View style={styles.empty}>
      <Text style={styles.emptyEmoji}>🌿</Text>
      <Text style={styles.emptyText}>No activities match those filters</Text>
      <TouchableOpacity
        onPress={() => { setActiveTime(null); setActiveCategory(null); }}
        style={styles.emptyBtn}
      >
        <Text style={styles.emptyBtnText}>Show all</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          hitSlop={12}
          style={styles.closeBtn}
        >
          <Text style={styles.closeBtnText}>✕</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Offline Activities</Text>
        <View style={{ width: 32 }} />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <ActivityCard
            activity={item}
            isFav={favouriteIds.includes(item.id)}
            onToggleFav={() => toggleFavourite(item.id)}
          />
        )}
        ListHeaderComponent={ListHeader}
        ListEmptyComponent={EmptyState}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: insets.bottom + spacing[6] },
        ]}
        showsVerticalScrollIndicator={false}
        initialNumToRender={12}
        maxToRenderPerBatch={12}
      />
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Styles
// ─────────────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex:            1,
    backgroundColor: colors.background,
  },

  // ── Header ─────────────────────────────────────────────────────────────────
  header: {
    flexDirection:  'row',
    alignItems:     'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing[5],
    paddingVertical:   spacing[4],
    backgroundColor:   colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  headerTitle: {
    fontSize:   fontSize.lg,
    fontWeight: fontWeight.semibold,
    color:      colors.text.primary,
  },
  closeBtn: {
    width:          32,
    height:         32,
    borderRadius:   borderRadius.full,
    backgroundColor: colors.neutral[100],
    alignItems:     'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    fontSize:  fontSize.sm,
    color:     colors.text.secondary,
    fontWeight: fontWeight.semibold,
  },

  // ── List ───────────────────────────────────────────────────────────────────
  listContent: {
    paddingHorizontal: spacing[5],
  },

  // ── Context banner ─────────────────────────────────────────────────────────
  contextBanner: {
    marginTop:    spacing[4],
    marginBottom: spacing[2],
    paddingHorizontal: spacing[4],
    paddingVertical:   spacing[3],
    backgroundColor:   colors.primary[50],
    borderRadius:      borderRadius.lg,
    borderLeftWidth:   3,
    borderLeftColor:   colors.primary[400],
  },
  contextText: {
    fontSize:   fontSize.base,
    color:      colors.text.secondary,
    lineHeight: fontSize.base * 1.5,
  },
  contextApp: {
    fontWeight: fontWeight.semibold,
    color:      colors.primary[500],
  },

  // ── Surprise button ────────────────────────────────────────────────────────
  surpriseBtnWrap: {
    marginTop:    spacing[4],
    marginBottom: spacing[3],
  },
  surpriseBtn: {
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:    'center',
    gap:               spacing[2],
    backgroundColor:   colors.primary[500],
    borderRadius:      borderRadius.xl,
    paddingVertical:   spacing[4],
    ...shadows.md,
  },
  surpriseBtnIcon: {
    fontSize: fontSize.xl,
  },
  surpriseBtnText: {
    fontSize:   fontSize.md,
    fontWeight: fontWeight.semibold,
    color:      colors.text.inverse,
    letterSpacing: 0.3,
  },

  // ── Surprise card ──────────────────────────────────────────────────────────
  surpriseCard: {
    backgroundColor: colors.surface,
    borderRadius:    borderRadius['2xl'],
    borderWidth:     2,
    padding:         spacing[5],
    marginBottom:    spacing[4],
    ...shadows.md,
  },
  surpriseHeader: {
    flexDirection:  'row',
    justifyContent: 'space-between',
    alignItems:     'center',
    marginBottom:   spacing[3],
  },
  surpriseLabel: {
    fontSize:   fontSize.sm,
    fontWeight: fontWeight.semibold,
    color:      colors.text.tertiary,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  surpriseEmoji: {
    fontSize:     48,
    marginBottom: spacing[3],
    textAlign:    'center',
  },
  surpriseTitle: {
    fontSize:     fontSize.xl,
    fontWeight:   fontWeight.bold,
    color:        colors.text.primary,
    textAlign:    'center',
    marginBottom: spacing[2],
    lineHeight:   fontSize.xl * 1.35,
  },
  surpriseDesc: {
    fontSize:     fontSize.base,
    color:        colors.text.secondary,
    textAlign:    'center',
    lineHeight:   fontSize.base * 1.6,
    marginBottom: spacing[4],
  },
  surpriseMeta: {
    flexDirection:  'row',
    justifyContent: 'center',
    gap:            spacing[2],
  },

  // ── Filters ────────────────────────────────────────────────────────────────
  filterLabel: {
    fontSize:     fontSize.sm,
    fontWeight:   fontWeight.semibold,
    color:        colors.text.tertiary,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginTop:    spacing[5],
    marginBottom: spacing[2],
  },
  pillRow: {
    gap:            spacing[2],
    paddingRight:   spacing[5],
  },
  pill: {
    flexDirection:     'row',
    alignItems:        'center',
    gap:               spacing[1],
    paddingHorizontal: spacing[4],
    paddingVertical:   spacing[2],
    borderRadius:      borderRadius.full,
    borderWidth:       1.5,
    borderColor:       colors.border,
    backgroundColor:   colors.surface,
  },
  pillActive: {
    backgroundColor: colors.primary[500],
    borderColor:     colors.primary[500],
  },
  pillEmoji: {
    fontSize: fontSize.sm,
  },
  pillText: {
    fontSize:   fontSize.sm,
    fontWeight: fontWeight.medium,
    color:      colors.text.secondary,
  },
  pillTextActive: {
    color: colors.text.inverse,
  },

  // ── Count row ──────────────────────────────────────────────────────────────
  countRow: {
    flexDirection:  'row',
    justifyContent: 'space-between',
    alignItems:     'center',
    marginTop:      spacing[4],
    marginBottom:   spacing[2],
  },
  countText: {
    fontSize: fontSize.sm,
    color:    colors.text.tertiary,
  },
  clearText: {
    fontSize:   fontSize.sm,
    fontWeight: fontWeight.medium,
    color:      colors.primary[500],
  },

  // ── Activity card ──────────────────────────────────────────────────────────
  card: {
    flexDirection:     'row',
    alignItems:        'flex-start',
    backgroundColor:   colors.surface,
    borderRadius:      borderRadius.xl,
    borderWidth:       1,
    borderColor:       colors.borderLight,
    padding:           spacing[4],
    marginBottom:      spacing[3],
    ...shadows.xs,
  },
  cardFav: {
    borderColor:     colors.primary[300],
    backgroundColor: colors.primary[50],
  },
  cardLeft: {
    width:           44,
    height:          44,
    borderRadius:    borderRadius.lg,
    backgroundColor: colors.surfaceAlt,
    alignItems:      'center',
    justifyContent:  'center',
    marginRight:     spacing[3],
    flexShrink:      0,
  },
  cardEmoji: {
    fontSize: 22,
  },
  cardBody: {
    flex: 1,
  },
  cardTitle: {
    fontSize:     fontSize.base,
    fontWeight:   fontWeight.semibold,
    color:        colors.text.primary,
    lineHeight:   fontSize.base * 1.35,
    marginBottom: spacing[1],
  },
  cardDesc: {
    fontSize:     fontSize.sm,
    color:        colors.text.secondary,
    lineHeight:   fontSize.sm * 1.5,
    marginBottom: spacing[2],
  },
  cardMeta: {
    flexDirection: 'row',
    gap:           spacing[2],
  },
  cardFavBtn: {
    paddingLeft: spacing[2],
    paddingTop:  spacing[0.5],
  },

  // ── Shared badges ──────────────────────────────────────────────────────────
  timeBadge: {
    paddingHorizontal: spacing[2],
    paddingVertical:   spacing[0.5],
    borderRadius:      borderRadius.full,
  },
  timeBadgeText: {
    fontSize:   fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  catBadge: {
    paddingHorizontal: spacing[2],
    paddingVertical:   spacing[0.5],
    borderRadius:      borderRadius.full,
  },
  catBadgeText: {
    fontSize:   fontSize.xs,
    fontWeight: fontWeight.medium,
  },
  favIcon: {
    fontSize: 18,
  },

  // ── Empty state ─────────────────────────────────────────────────────────────
  empty: {
    alignItems:   'center',
    paddingTop:   spacing[12],
    paddingBottom: spacing[8],
  },
  emptyEmoji: {
    fontSize:     48,
    marginBottom: spacing[3],
  },
  emptyText: {
    fontSize:     fontSize.md,
    color:        colors.text.secondary,
    textAlign:    'center',
    marginBottom: spacing[5],
  },
  emptyBtn: {
    paddingHorizontal: spacing[6],
    paddingVertical:   spacing[3],
    backgroundColor:   colors.primary[500],
    borderRadius:      borderRadius.xl,
  },
  emptyBtnText: {
    fontSize:   fontSize.base,
    fontWeight: fontWeight.semibold,
    color:      colors.text.inverse,
  },
});
