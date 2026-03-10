/**
 * TopApps — ranked list of the top 5 apps for the period.
 *
 * Each row shows:
 *   rank · category-emoji icon · app name + open count · time used · mini bar
 *
 * The mini bar is proportional to the #1 app's time so ranking is visual.
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import type { AppUsageRecord } from '../../../services/screenTimeService';
import { colors, spacing, fontSize, fontWeight, borderRadius } from '../../../theme';

// ─────────────────────────────────────────────────────────────────────────────
//  Category emoji map (matches Dashboard)
// ─────────────────────────────────────────────────────────────────────────────

const CATEGORY_EMOJI: Record<string, string> = {
  social:        '💬',
  entertainment: '🎬',
  productivity:  '💼',
  other:         '📱',
};

// ─────────────────────────────────────────────────────────────────────────────
//  Helpers
// ─────────────────────────────────────────────────────────────────────────────

function msToLabel(ms: number): string {
  const mins = Math.round(ms / 60_000);
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

const RANK_COLOR = ['#FFD700', '#C0C0C0', '#CD7F32', colors.neutral[300], colors.neutral[200]];

// ─────────────────────────────────────────────────────────────────────────────
//  Row
// ─────────────────────────────────────────────────────────────────────────────

interface RowProps {
  app:    AppUsageRecord;
  rank:   number;
  maxMs:  number;
}

function AppRow({ app, rank, maxMs }: RowProps) {
  const pct   = maxMs > 0 ? Math.min(app.totalTimeMs / maxMs, 1) : 0;
  const emoji = CATEGORY_EMOJI[app.category] ?? '📱';

  return (
    <View style={styles.row}>
      {/* Rank */}
      <View style={[styles.rankBadge, { backgroundColor: RANK_COLOR[rank - 1] }]}>
        <Text style={styles.rankText}>{rank}</Text>
      </View>

      {/* Icon */}
      <View style={styles.iconWrap}>
        <Text style={styles.icon}>{emoji}</Text>
      </View>

      {/* Name + opens */}
      <View style={styles.nameCol}>
        <Text style={styles.appName} numberOfLines={1}>{app.appName}</Text>
        <Text style={styles.openCount}>{app.openCount} opens</Text>
      </View>

      {/* Time + mini bar */}
      <View style={styles.rightCol}>
        <Text style={styles.timeLabel}>{msToLabel(app.totalTimeMs)}</Text>
        <View style={styles.miniTrack}>
          <View style={[styles.miniFill, { width: `${Math.round(pct * 100)}%` }]} />
        </View>
      </View>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  List
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  apps: AppUsageRecord[];
}

export default function TopApps({ apps }: Props) {
  const top5  = apps.slice(0, 5);
  const maxMs = top5[0]?.totalTimeMs ?? 1;

  if (top5.length === 0) return null;

  return (
    <View>
      <Text style={styles.title}>Top 5 apps</Text>
      {top5.map((app, i) => (
        <AppRow key={app.packageName} app={app} rank={i + 1} maxMs={maxMs} />
      ))}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Styles
// ─────────────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  title: {
    fontSize:     fontSize.xs,
    fontWeight:   fontWeight.semibold,
    color:        colors.text.tertiary,
    textTransform:'uppercase',
    letterSpacing: 0.8,
    marginBottom: spacing[3],
  },
  row: {
    flexDirection:   'row',
    alignItems:      'center',
    paddingVertical: spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    gap:             spacing[3],
  },

  rankBadge: {
    width:          24,
    height:         24,
    borderRadius:   12,
    alignItems:     'center',
    justifyContent: 'center',
    flexShrink:     0,
  },
  rankText: {
    fontSize:   fontSize.xs,
    fontWeight: fontWeight.bold,
    color:      colors.neutral[800],
    lineHeight: 16,
  },

  iconWrap: {
    width:           36,
    height:          36,
    borderRadius:    borderRadius.md,
    backgroundColor: colors.primary[50],
    alignItems:      'center',
    justifyContent:  'center',
    flexShrink:      0,
  },
  icon: { fontSize: 18 },

  nameCol: {
    flex:    1,
    minWidth: 0,
  },
  appName: {
    fontSize:   fontSize.base,
    fontWeight: fontWeight.semibold,
    color:      colors.text.primary,
  },
  openCount: {
    fontSize:  fontSize.xs,
    color:     colors.text.tertiary,
    marginTop: spacing[0.5],
  },

  rightCol: {
    alignItems: 'flex-end',
    flexShrink: 0,
    minWidth:   60,
  },
  timeLabel: {
    fontSize:   fontSize.base,
    fontWeight: fontWeight.bold,
    color:      colors.primary[600],
  },
  miniTrack: {
    width:           56,
    height:          4,
    backgroundColor: colors.primary[100],
    borderRadius:    borderRadius.full,
    overflow:        'hidden',
    marginTop:       spacing[1],
  },
  miniFill: {
    height:          '100%',
    backgroundColor: colors.primary[400],
    borderRadius:    borderRadius.full,
  },
});
