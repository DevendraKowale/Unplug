/**
 * SettingsScreen
 *
 * Full-screen settings pushed from the Profile tab.
 *
 * Sections:
 *   1. Notifications — individual toggles + daily reminder time
 *   2. Notification Batching — master toggle + delivery window editor
 *   3. Appearance — Light / Dark / System theme selector
 *   4. About + reset
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  Switch,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Platform,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation }     from '@react-navigation/native';
import { tapLight, tapMedium, selectionChanged } from '../../utils/haptics';

import { useSettingsStore }  from '../../store/settingsStore';
import type { Theme, BatchWindow } from '../../store/settingsStore';
import { useUserStore }      from '../../store/userStore';
import { useBlockStore }     from '../../store/blockStore';
import { useChallengeStore } from '../../store/challengeStore';
import {
  colors, spacing, fontSize, fontWeight, borderRadius, shadows,
} from '../../theme';

// ─────────────────────────────────────────────────────────────────────────────
//  Sub-components
// ─────────────────────────────────────────────────────────────────────────────

function SectionLabel({ title }: { title: string }) {
  return <Text style={styles.sectionLabel}>{title}</Text>;
}

function SettingCard({ children }: { children: React.ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

interface ToggleRowProps {
  label:    string;
  sublabel?: string;
  value:    boolean;
  onToggle: () => void;
  last?:    boolean;
}

function ToggleRow({ label, sublabel, value, onToggle, last }: ToggleRowProps) {
  return (
    <View
      style={[styles.row, !last && styles.rowBorder]}
      accessible
      accessibilityLabel={label + (sublabel ? `. ${sublabel}` : '')}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
    >
      <View style={styles.rowText}>
        <Text style={styles.rowLabel}>{label}</Text>
        {sublabel ? <Text style={styles.rowSub}>{sublabel}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={() => { tapLight(); onToggle(); }}
        trackColor={{ false: colors.neutral[200], true: colors.primary[400] }}
        thumbColor={value ? colors.primary[600] : colors.neutral[400]}
        accessibilityLabel={label}
      />
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Time display helper
// ─────────────────────────────────────────────────────────────────────────────

function fmtTime(t: string) {
  const [hh, mm] = t.split(':').map(Number);
  const ampm = hh >= 12 ? 'PM' : 'AM';
  const h    = hh % 12 || 12;
  return `${h}:${String(mm).padStart(2, '0')} ${ampm}`;
}

// Time options for the picker (every 30 minutes)
const TIME_OPTIONS: string[] = [];
for (let h = 0; h < 24; h++) {
  for (const m of [0, 30]) {
    TIME_OPTIONS.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  Inline time picker (horizontal scroll of chips)
// ─────────────────────────────────────────────────────────────────────────────

function TimePicker({
  value,
  onChange,
}: { value: string; onChange: (t: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.timeScroll}>
      <View style={styles.timeRow}>
        {TIME_OPTIONS.map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.timeChip, value === t && styles.timeChipActive]}
            activeOpacity={0.7}
            onPress={() => onChange(t)}
          >
            <Text style={[styles.timeChipLabel, value === t && styles.timeChipLabelActive]}>
              {fmtTime(t)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Batch window row
// ─────────────────────────────────────────────────────────────────────────────

function BatchWindowRow({
  window: win,
  onChangeTime,
  onRemove,
  canRemove,
}: {
  window:       BatchWindow;
  onChangeTime: (id: string, t: string) => void;
  onRemove:     (id: string) => void;
  canRemove:    boolean;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <View style={styles.batchWindowCard}>
      <TouchableOpacity
        style={styles.batchWindowHeader}
        onPress={() => setExpanded((v) => !v)}
        activeOpacity={0.8}
      >
        <Text style={styles.batchWindowLabel}>{win.label}</Text>
        <Text style={styles.batchWindowTime}>{fmtTime(win.time)}</Text>
        {canRemove && (
          <TouchableOpacity
            onPress={() => onRemove(win.id)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.removeBtn}
          >
            <Text style={styles.removeBtnText}>✕</Text>
          </TouchableOpacity>
        )}
      </TouchableOpacity>
      {expanded && (
        <View style={styles.batchWindowPicker}>
          <TimePicker
            value={win.time}
            onChange={(t) => onChangeTime(win.id, t)}
          />
        </View>
      )}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Theme selector
// ─────────────────────────────────────────────────────────────────────────────

const THEME_OPTIONS: { value: Theme; label: string; emoji: string }[] = [
  { value: 'light',  label: 'Light',  emoji: '☀️' },
  { value: 'dark',   label: 'Dark',   emoji: '🌙' },
  { value: 'system', label: 'System', emoji: '📱' },
];

function ThemeSelector({
  value,
  onChange,
}: { value: Theme; onChange: (t: Theme) => void }) {
  return (
    <View style={styles.themeRow}>
      {THEME_OPTIONS.map((opt) => (
        <TouchableOpacity
          key={opt.value}
          style={[styles.themeBtn, value === opt.value && styles.themeBtnActive]}
          activeOpacity={0.75}
          onPress={() => { selectionChanged(); onChange(opt.value); }}
          accessibilityLabel={`${opt.label} theme`}
          accessibilityRole="radio"
          accessibilityState={{ selected: value === opt.value }}
        >
          <Text style={styles.themeEmoji}>{opt.emoji}</Text>
          <Text style={[styles.themeLabel, value === opt.value && styles.themeLabelActive]}>
            {opt.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Main screen
// ─────────────────────────────────────────────────────────────────────────────

export default function SettingsScreen() {
  const insets     = useSafeAreaInsets();
  const navigation = useNavigation();

  const theme            = useSettingsStore((s) => s.theme);
  const notifications    = useSettingsStore((s) => s.notifications);
  const batching         = useSettingsStore((s) => s.batching);
  const setTheme         = useSettingsStore((s) => s.setTheme);
  const toggleNotif      = useSettingsStore((s) => s.toggleNotification);
  const setNotifications = useSettingsStore((s) => s.setNotifications);
  const setBatching      = useSettingsStore((s) => s.setBatching);
  const upsertWindow     = useSettingsStore((s) => s.upsertBatchWindow);
  const removeWindow     = useSettingsStore((s) => s.removeBatchWindow);
  const resetSettings    = useSettingsStore((s) => s.reset);

  const resetUser        = useUserStore((s) => s.reset);
  const resetBlock       = useBlockStore((s) => s.reset);
  const resetChallenges  = useChallengeStore((s) => s.reset);

  // Local state for reminder time picker visibility
  const [reminderExpanded, setReminderExpanded] = useState(false);

  const handleAddWindow = () => {
    const id   = `window_${Date.now()}`;
    upsertWindow({ id, label: 'Custom', time: '12:00' });
  };

  const handleResetAll = () => {
    Alert.alert(
      'Reset all data',
      'This will permanently erase all your sessions, challenges, and settings. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text:  'Reset Everything',
          style: 'destructive',
          onPress: () => {
            resetUser();
            resetBlock();
            resetChallenges();
            resetSettings();
          },
        },
      ],
    );
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => { tapLight(); navigation.goBack(); }}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          accessibilityLabel="Go back"
          accessibilityRole="button"
          style={{ minHeight: 44, minWidth: 44, justifyContent: 'center' }}
        >
          <Text style={styles.backBtn}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Settings</Text>
        <View style={{ width: 56 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + spacing[8] },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── 1. Notifications ───────────────────────────────────────────── */}
        <Animated.View entering={FadeInDown.delay(0).duration(300)}>
          <SectionLabel title="Notifications" />
          <SettingCard>
            <ToggleRow
              label="Daily goal reminder"
              sublabel="Nudge you toward your screen-time goal"
              value={notifications.dailyReminder}
              onToggle={() => toggleNotif('dailyReminder')}
            />
            {/* Reminder time picker */}
            {notifications.dailyReminder && (
              <View style={styles.subRow}>
                <TouchableOpacity
                  style={styles.timePickerToggle}
                  onPress={() => setReminderExpanded((v) => !v)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.timePickerLabel}>Reminder time</Text>
                  <Text style={styles.timePickerValue}>{fmtTime(notifications.dailyReminderTime)}</Text>
                </TouchableOpacity>
                {reminderExpanded && (
                  <TimePicker
                    value={notifications.dailyReminderTime}
                    onChange={(t) => setNotifications({ dailyReminderTime: t })}
                  />
                )}
              </View>
            )}

            <ToggleRow
              label="Weekly report"
              sublabel="Sunday evening summary of your week"
              value={notifications.weeklyReport}
              onToggle={() => toggleNotif('weeklyReport')}
            />

            <ToggleRow
              label="Streak alerts"
              sublabel="Celebrate and protect your streaks"
              value={notifications.streakAlerts}
              onToggle={() => toggleNotif('streakAlerts')}
            />

            <ToggleRow
              label="Session complete"
              sublabel="Notify when a focus session finishes"
              value={notifications.sessionComplete}
              onToggle={() => toggleNotif('sessionComplete')}
            />

            <ToggleRow
              label="Challenge complete"
              sublabel="Celebrate finishing a challenge"
              value={notifications.challengeComplete}
              onToggle={() => toggleNotif('challengeComplete')}
            />

            <ToggleRow
              label="Goal nudge"
              sublabel="Alert when you're close to your daily limit"
              value={notifications.goalNudge}
              onToggle={() => toggleNotif('goalNudge')}
              last
            />
          </SettingCard>
        </Animated.View>

        {/* ── 2. Notification batching ────────────────────────────────────── */}
        <Animated.View entering={FadeInDown.delay(60).duration(300)}>
          <SectionLabel title="Notification Batching" />
          <SettingCard>
            <ToggleRow
              label="Batch notifications"
              sublabel="Group non-urgent alerts and deliver at set times"
              value={batching.enabled}
              onToggle={() => setBatching({ enabled: !batching.enabled })}
              last={!batching.enabled}
            />

            {batching.enabled && (
              <View style={styles.batchWindows}>
                <Text style={styles.batchWindowsTitle}>Delivery windows</Text>
                {batching.windows.map((win) => (
                  <BatchWindowRow
                    key={win.id}
                    window={win}
                    onChangeTime={(id, t) => upsertWindow({ ...win, id, time: t })}
                    onRemove={removeWindow}
                    canRemove={batching.windows.length > 1}
                  />
                ))}
                {batching.windows.length < 3 && (
                  <TouchableOpacity
                    style={styles.addWindowBtn}
                    activeOpacity={0.75}
                    onPress={handleAddWindow}
                  >
                    <Text style={styles.addWindowLabel}>+ Add window</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </SettingCard>
        </Animated.View>

        {/* ── 3. Appearance ───────────────────────────────────────────────── */}
        <Animated.View entering={FadeInDown.delay(120).duration(300)}>
          <SectionLabel title="Appearance" />
          <SettingCard>
            <Text style={styles.themeRowLabel}>App theme</Text>
            <ThemeSelector value={theme} onChange={setTheme} />
          </SettingCard>
        </Animated.View>

        {/* ── 4. About ────────────────────────────────────────────────────── */}
        <Animated.View entering={FadeInDown.delay(180).duration(300)}>
          <SectionLabel title="About" />
          <SettingCard>
            <View style={styles.aboutRow}>
              <Text style={styles.aboutLabel}>UnPlug</Text>
              <Text style={styles.aboutValue}>v1.0.0</Text>
            </View>
            <View style={[styles.aboutRow, { borderBottomWidth: 0 }]}>
              <Text style={styles.aboutLabel}>Built with</Text>
              <Text style={styles.aboutValue}>Expo + React Native</Text>
            </View>
          </SettingCard>
        </Animated.View>

        {/* ── Danger zone ─────────────────────────────────────────────────── */}
        <Animated.View entering={FadeInDown.delay(240).duration(300)}>
          <TouchableOpacity
            style={styles.dangerBtn}
            activeOpacity={0.8}
            onPress={handleResetAll}
          >
            <Text style={styles.dangerLabel}>Reset all data</Text>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>
    </View>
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

  header: {
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:    'space-between',
    paddingHorizontal: spacing[5],
    paddingVertical:   spacing[4],
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    backgroundColor:   colors.surface,
  },
  backBtn: {
    fontSize:   fontSize.base,
    color:      colors.primary[500],
    fontWeight: fontWeight.semibold,
    width:      56,
  },
  headerTitle: {
    fontSize:   fontSize.lg,
    fontWeight: fontWeight.bold,
    color:      colors.text.primary,
  },

  scroll:  { flex: 1 },
  content: {
    paddingHorizontal: spacing[5],
    paddingTop:        spacing[5],
  },

  sectionLabel: {
    fontSize:     fontSize.xs,
    fontWeight:   fontWeight.bold,
    color:        colors.text.tertiary,
    textTransform: 'uppercase' as const,
    letterSpacing: 1,
    marginBottom:  spacing[2],
    marginTop:     spacing[4],
  },

  card: {
    backgroundColor: colors.surface,
    borderRadius:    borderRadius.xl,
    paddingHorizontal: spacing[4],
    ...shadows.sm,
  },

  row: {
    flexDirection:   'row',
    alignItems:      'center',
    paddingVertical: spacing[3],
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  rowText: { flex: 1, paddingRight: spacing[3] },
  rowLabel: {
    fontSize:   fontSize.base,
    fontWeight: fontWeight.medium,
    color:      colors.text.primary,
  },
  rowSub: {
    fontSize:  fontSize.xs,
    color:     colors.text.tertiary,
    marginTop: 2,
  },

  subRow: {
    paddingBottom:    spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  timePickerToggle: {
    flexDirection:  'row',
    alignItems:     'center',
    justifyContent: 'space-between',
    paddingVertical: spacing[2],
  },
  timePickerLabel: {
    fontSize:   fontSize.sm,
    color:      colors.text.secondary,
    fontWeight: fontWeight.medium,
  },
  timePickerValue: {
    fontSize:   fontSize.sm,
    color:      colors.primary[500],
    fontWeight: fontWeight.semibold,
  },
  timeScroll: { marginHorizontal: -spacing[4] },
  timeRow: {
    flexDirection:  'row',
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
    gap:            spacing[2],
  },
  timeChip: {
    paddingHorizontal: spacing[3],
    paddingVertical:   spacing[1.5],
    borderRadius:      borderRadius.full,
    borderWidth:       1,
    borderColor:       colors.neutral[200],
    backgroundColor:   colors.surface,
  },
  timeChipActive: {
    borderColor:     colors.primary[400],
    backgroundColor: colors.primary[50],
  },
  timeChipLabel: {
    fontSize:   fontSize.xs,
    color:      colors.text.secondary,
    fontWeight: fontWeight.medium,
  },
  timeChipLabelActive: {
    color:      colors.primary[600],
    fontWeight: fontWeight.semibold,
  },

  // Batch windows
  batchWindows: {
    paddingTop:    spacing[2],
    paddingBottom: spacing[3],
    gap:           spacing[2],
  },
  batchWindowsTitle: {
    fontSize:     fontSize.xs,
    fontWeight:   fontWeight.semibold,
    color:        colors.text.tertiary,
    marginBottom: spacing[1],
  },
  batchWindowCard: {
    borderWidth:     1,
    borderColor:     colors.borderLight,
    borderRadius:    borderRadius.lg,
    overflow:        'hidden',
  },
  batchWindowHeader: {
    flexDirection:   'row',
    alignItems:      'center',
    paddingHorizontal: spacing[3],
    paddingVertical:  spacing[2.5],
    gap:             spacing[2],
  },
  batchWindowLabel: {
    flex:       1,
    fontSize:   fontSize.sm,
    fontWeight: fontWeight.medium,
    color:      colors.text.primary,
  },
  batchWindowTime: {
    fontSize:   fontSize.sm,
    color:      colors.primary[500],
    fontWeight: fontWeight.semibold,
  },
  removeBtn: {
    width:          20,
    height:         20,
    borderRadius:   10,
    backgroundColor: colors.neutral[100],
    alignItems:     'center',
    justifyContent: 'center',
  },
  removeBtnText: {
    fontSize: 10,
    color:    colors.text.tertiary,
  },
  batchWindowPicker: {
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    backgroundColor: colors.neutral[50],
  },
  addWindowBtn: {
    paddingVertical: spacing[2],
    alignItems:      'center',
    borderWidth:     1.5,
    borderColor:     colors.primary[200],
    borderStyle:     'dashed' as const,
    borderRadius:    borderRadius.lg,
  },
  addWindowLabel: {
    fontSize:   fontSize.sm,
    color:      colors.primary[500],
    fontWeight: fontWeight.semibold,
  },

  // Theme
  themeRowLabel: {
    fontSize:     fontSize.sm,
    fontWeight:   fontWeight.semibold,
    color:        colors.text.secondary,
    paddingTop:   spacing[3],
    marginBottom: spacing[3],
  },
  themeRow: {
    flexDirection:  'row',
    gap:            spacing[2],
    paddingBottom:  spacing[4],
  },
  themeBtn: {
    flex:            1,
    alignItems:      'center',
    paddingVertical: spacing[3],
    borderRadius:    borderRadius.lg,
    borderWidth:     1.5,
    borderColor:     colors.neutral[200],
    backgroundColor: colors.surface,
  },
  themeBtnActive: {
    borderColor:     colors.primary[400],
    backgroundColor: colors.primary[50],
  },
  themeEmoji: {
    fontSize:     20,
    marginBottom: spacing[1],
  },
  themeLabel: {
    fontSize:   fontSize.xs,
    color:      colors.text.secondary,
    fontWeight: fontWeight.medium,
  },
  themeLabelActive: {
    color:      colors.primary[600],
    fontWeight: fontWeight.semibold,
  },

  // About
  aboutRow: {
    flexDirection:     'row',
    alignItems:        'center',
    justifyContent:    'space-between',
    paddingVertical:   spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  aboutLabel: {
    fontSize:   fontSize.base,
    fontWeight: fontWeight.medium,
    color:      colors.text.primary,
  },
  aboutValue: {
    fontSize: fontSize.sm,
    color:    colors.text.tertiary,
  },

  // Danger zone
  dangerBtn: {
    marginTop:       spacing[4],
    paddingVertical: spacing[4],
    borderRadius:    borderRadius.xl,
    borderWidth:     1.5,
    borderColor:     '#E76F51',
    alignItems:      'center',
  },
  dangerLabel: {
    fontSize:   fontSize.base,
    fontWeight: fontWeight.semibold,
    color:      '#E76F51',
  },
});
