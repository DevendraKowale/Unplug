/**
 * ChallengeBuilder
 *
 * Full-screen modal for creating a custom challenge.
 *
 * Fields:
 *   • Challenge name (TextInput)
 *   • Apps to block (chip select from user's frequentApps + common defaults)
 *   • Daily block duration in minutes (slider, 15–240)
 *   • Block start hour (hour picker, 0–23)
 *   • Total days (slider, 1–90)
 *   • Reminder time (hour + minute pickers)
 *   • Block mode toggle (Gentle / Hard)
 *
 * On "Create Challenge":
 *   • challengeStore.addChallenge()
 *   • blockStore.addRule()
 *   • navigation.goBack()
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
  KeyboardAvoidingView,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useChallengeStore } from '../../store/challengeStore';
import { useBlockStore } from '../../store/blockStore';
import { useUserStore } from '../../store/userStore';
import {
  colors, spacing, fontSize, fontWeight, borderRadius, shadows,
} from '../../theme';

// ─────────────────────────────────────────────────────────────────────────────
//  Constants
// ─────────────────────────────────────────────────────────────────────────────

const COMMON_APPS = [
  'Instagram', 'TikTok', 'Twitter', 'YouTube',
  'Facebook', 'Snapchat', 'Reddit', 'LinkedIn',
];

const DURATION_STEPS  = [15, 30, 45, 60, 90, 120, 180, 240];
const TOTAL_DAYS_STEPS = [3, 7, 14, 21, 30, 60, 90];

function pad(n: number) { return String(n).padStart(2, '0'); }

function hourLabel(h: number): string {
  if (h === 0)  return '12 AM';
  if (h < 12)  return `${h} AM`;
  if (h === 12) return '12 PM';
  return `${h - 12} PM`;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Step slider (shows discrete steps as a row of chips)
// ─────────────────────────────────────────────────────────────────────────────

interface StepPickerProps {
  steps:    number[];
  value:    number;
  onChange: (v: number) => void;
  format:   (v: number) => string;
}

function StepPicker({ steps, value, onChange, format }: StepPickerProps) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.stepScroll}>
      <View style={styles.stepRow}>
        {steps.map((s) => (
          <TouchableOpacity
            key={s}
            style={[styles.stepChip, value === s && styles.stepChipActive]}
            activeOpacity={0.7}
            onPress={() => onChange(s)}
          >
            <Text style={[styles.stepLabel, value === s && styles.stepLabelActive]}>
              {format(s)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Hour picker (0–23 as a horizontal scroll)
// ─────────────────────────────────────────────────────────────────────────────

function HourPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const hours = Array.from({ length: 24 }, (_, i) => i);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.stepScroll}>
      <View style={styles.stepRow}>
        {hours.map((h) => (
          <TouchableOpacity
            key={h}
            style={[styles.stepChip, value === h && styles.stepChipActive]}
            activeOpacity={0.7}
            onPress={() => onChange(h)}
          >
            <Text style={[styles.stepLabel, value === h && styles.stepLabelActive]}>
              {hourLabel(h)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  App chip (selectable)
// ─────────────────────────────────────────────────────────────────────────────

function AppChip({
  label, selected, onToggle,
}: { label: string; selected: boolean; onToggle: () => void }) {
  return (
    <TouchableOpacity
      style={[styles.appChip, selected && styles.appChipSelected]}
      activeOpacity={0.7}
      onPress={onToggle}
    >
      <Text style={[styles.appChipLabel, selected && styles.appChipLabelSelected]}>
        {selected ? '✓ ' : ''}{label}
      </Text>
    </TouchableOpacity>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Main component
// ─────────────────────────────────────────────────────────────────────────────

export default function ChallengeBuilder() {
  const navigation   = useNavigation();
  const insets       = useSafeAreaInsets();
  const addChallenge = useChallengeStore((s) => s.addChallenge);
  const addRule      = useBlockStore((s) => s.addRule);
  const frequentApps = useUserStore((s) => s.frequentApps);

  // ── Form state ───────────────────────────────────────────────────────────

  const [name,         setName]         = useState('');
  const [selectedApps, setSelectedApps] = useState<string[]>([]);
  const [durationMin,  setDurationMin]  = useState(60);
  const [startHour,    setStartHour]    = useState(20);
  const [totalDays,    setTotalDays]    = useState(7);
  const [reminderHour, setReminderHour] = useState(8);
  const [reminderMin,  setReminderMin]  = useState(0);
  const [hardMode,     setHardMode]     = useState(false);

  // Merge unique app names
  const allApps = Array.from(new Set([...frequentApps, ...COMMON_APPS]));

  const toggleApp = (app: string) =>
    setSelectedApps((prev) =>
      prev.includes(app) ? prev.filter((a) => a !== app) : [...prev, app],
    );

  // ── Validation & submit ──────────────────────────────────────────────────

  const handleCreate = () => {
    if (!name.trim()) {
      Alert.alert('Name required', 'Please give your challenge a name.');
      return;
    }

    const endHour = (startHour + Math.floor(durationMin / 60)) % 24;

    // 1. Add to challenge store
    addChallenge({
      id:          `custom_${Date.now()}`,
      title:       name.trim(),
      description: `${durationMin}min daily block · ${totalDays} days`,
      type:        'milestone',
      category:    'screen_time',
      target:      totalDays,
      unit:        'days',
      xpReward:    Math.round(totalDays * 10 + durationMin * 0.5),
    });

    // 2. Create scheduled block rule
    if (selectedApps.length > 0) {
      addRule({
        label:        name.trim(),
        packageNames: selectedApps,
        blockMode:    hardMode ? 'hard' : 'gentle',
        days:         [],           // every day
        startHour,
        endHour,
        enabled:      true,
      });
    }

    navigation.goBack();
  };

  // ─────────────────────────────────────────────────────────────────────────

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.root, { paddingTop: insets.top }]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
            <Text style={styles.cancelBtn}>Cancel</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Custom Challenge</Text>
          <View style={{ width: 56 }} />
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing[6] }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* ── Name ─────────────────────────────────────────────────────── */}
          <Text style={styles.label}>Challenge name</Text>
          <TextInput
            style={styles.nameInput}
            placeholder="e.g. No Scrolling Before Noon"
            placeholderTextColor={colors.text.tertiary}
            value={name}
            onChangeText={setName}
            maxLength={50}
            returnKeyType="done"
          />

          {/* ── Apps to block ──────────────────────────────────────────── */}
          <Text style={styles.label}>Apps to block</Text>
          <Text style={styles.hint}>Tap to select</Text>
          <View style={styles.chipGrid}>
            {allApps.map((app) => (
              <AppChip
                key={app}
                label={app}
                selected={selectedApps.includes(app)}
                onToggle={() => toggleApp(app)}
              />
            ))}
          </View>

          {/* ── Daily block duration ───────────────────────────────────── */}
          <Text style={styles.label}>Daily block duration</Text>
          <StepPicker
            steps={DURATION_STEPS}
            value={durationMin}
            onChange={setDurationMin}
            format={(v) => v >= 60 ? `${v / 60}h` : `${v}m`}
          />

          {/* ── Block start hour ───────────────────────────────────────── */}
          <Text style={styles.label}>Block starts at</Text>
          <HourPicker value={startHour} onChange={setStartHour} />

          {/* ── Total duration ─────────────────────────────────────────── */}
          <Text style={styles.label}>Challenge length</Text>
          <StepPicker
            steps={TOTAL_DAYS_STEPS}
            value={totalDays}
            onChange={setTotalDays}
            format={(v) => `${v} days`}
          />

          {/* ── Reminder time ──────────────────────────────────────────── */}
          <Text style={styles.label}>Daily reminder</Text>
          <View style={styles.reminderRow}>
            <View style={styles.reminderGroup}>
              <Text style={styles.reminderSub}>Hour</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.stepScroll}>
                <View style={styles.stepRow}>
                  {Array.from({ length: 24 }, (_, i) => i).map((h) => (
                    <TouchableOpacity
                      key={h}
                      style={[styles.stepChip, reminderHour === h && styles.stepChipActive]}
                      activeOpacity={0.7}
                      onPress={() => setReminderHour(h)}
                    >
                      <Text style={[styles.stepLabel, reminderHour === h && styles.stepLabelActive]}>
                        {pad(h)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
            </View>
            <View style={styles.reminderGroup}>
              <Text style={styles.reminderSub}>Min</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.stepScroll}>
                <View style={styles.stepRow}>
                  {[0, 15, 30, 45].map((m) => (
                    <TouchableOpacity
                      key={m}
                      style={[styles.stepChip, reminderMin === m && styles.stepChipActive]}
                      activeOpacity={0.7}
                      onPress={() => setReminderMin(m)}
                    >
                      <Text style={[styles.stepLabel, reminderMin === m && styles.stepLabelActive]}>
                        {pad(m)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
            </View>
          </View>
          <Text style={styles.reminderPreview}>
            Reminder set for {pad(reminderHour)}:{pad(reminderMin)}
          </Text>

          {/* ── Block mode ─────────────────────────────────────────────── */}
          <Text style={styles.label}>Block mode</Text>
          <View style={styles.modeRow}>
            <TouchableOpacity
              style={[styles.modeBtn, !hardMode && styles.modeBtnActive]}
              activeOpacity={0.75}
              onPress={() => setHardMode(false)}
            >
              <Text style={[styles.modeLabel, !hardMode && styles.modeLabelActive]}>😌 Gentle</Text>
              <Text style={styles.modeHint}>Soft reminder, can override</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeBtn, hardMode && styles.modeBtnHard]}
              activeOpacity={0.75}
              onPress={() => setHardMode(true)}
            >
              <Text style={[styles.modeLabel, hardMode && styles.modeLabelHard]}>🔒 Hard</Text>
              <Text style={styles.modeHint}>Requires passphrase to exit</Text>
            </TouchableOpacity>
          </View>

          {/* ── Create button ──────────────────────────────────────────── */}
          <TouchableOpacity
            style={[styles.createBtn, !name.trim() && styles.createBtnDisabled]}
            activeOpacity={0.8}
            onPress={handleCreate}
          >
            <Text style={styles.createLabel}>Create Challenge</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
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
    flexDirection:   'row',
    alignItems:      'center',
    justifyContent:  'space-between',
    paddingHorizontal: spacing[5],
    paddingVertical:  spacing[4],
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    backgroundColor:   colors.surface,
  },
  cancelBtn: {
    fontSize:   fontSize.base,
    color:      colors.text.secondary,
    fontWeight: fontWeight.medium,
  },
  headerTitle: {
    fontSize:   fontSize.lg,
    fontWeight: fontWeight.bold,
    color:      colors.text.primary,
  },

  scroll: { flex: 1 },
  content: {
    paddingHorizontal: spacing[5],
    paddingTop:        spacing[5],
  },

  label: {
    fontSize:     fontSize.sm,
    fontWeight:   fontWeight.semibold,
    color:        colors.text.secondary,
    marginBottom: spacing[2],
    marginTop:    spacing[4],
  },
  hint: {
    fontSize:     fontSize.xs,
    color:        colors.text.tertiary,
    marginBottom: spacing[2],
    marginTop:    -spacing[1],
  },

  nameInput: {
    borderWidth:     1.5,
    borderColor:     colors.neutral[200],
    borderRadius:    borderRadius.lg,
    padding:         spacing[4],
    fontSize:        fontSize.base,
    color:           colors.text.primary,
    backgroundColor: colors.surface,
  },

  chipGrid: {
    flexDirection: 'row',
    flexWrap:      'wrap',
    gap:           spacing[2],
  },
  appChip: {
    paddingHorizontal: spacing[3],
    paddingVertical:   spacing[1.5],
    borderRadius:      borderRadius.full,
    borderWidth:       1.5,
    borderColor:       colors.neutral[200],
    backgroundColor:   colors.surface,
  },
  appChipSelected: {
    borderColor:     colors.primary[400],
    backgroundColor: colors.primary[50],
  },
  appChipLabel: {
    fontSize:   fontSize.sm,
    color:      colors.text.secondary,
    fontWeight: fontWeight.medium,
  },
  appChipLabelSelected: {
    color: colors.primary[600],
  },

  stepScroll: { marginHorizontal: -spacing[5] },
  stepRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing[5],
    gap: spacing[2],
  },
  stepChip: {
    paddingHorizontal: spacing[3],
    paddingVertical:   spacing[1.5],
    borderRadius:      borderRadius.full,
    borderWidth:       1.5,
    borderColor:       colors.neutral[200],
    backgroundColor:   colors.surface,
  },
  stepChipActive: {
    borderColor:     colors.primary[400],
    backgroundColor: colors.primary[50],
  },
  stepLabel: {
    fontSize:   fontSize.sm,
    color:      colors.text.secondary,
    fontWeight: fontWeight.medium,
  },
  stepLabelActive: {
    color:      colors.primary[600],
    fontWeight: fontWeight.semibold,
  },

  reminderRow: {
    gap: spacing[3],
  },
  reminderGroup: {
    gap: spacing[1],
  },
  reminderSub: {
    fontSize:  fontSize.xs,
    color:     colors.text.tertiary,
    fontWeight: fontWeight.medium,
  },
  reminderPreview: {
    fontSize:   fontSize.sm,
    color:      colors.primary[500],
    fontWeight: fontWeight.medium,
    marginTop:  spacing[2],
  },

  modeRow: {
    flexDirection: 'row',
    gap:           spacing[3],
  },
  modeBtn: {
    flex:          1,
    padding:       spacing[3],
    borderRadius:  borderRadius.lg,
    borderWidth:   1.5,
    borderColor:   colors.neutral[200],
    backgroundColor: colors.surface,
  },
  modeBtnActive: {
    borderColor:     colors.primary[400],
    backgroundColor: colors.primary[50],
  },
  modeBtnHard: {
    borderColor:     '#E76F51',
    backgroundColor: '#FEF0EE',
  },
  modeLabel: {
    fontSize:     fontSize.base,
    fontWeight:   fontWeight.semibold,
    color:        colors.text.secondary,
    marginBottom: spacing[0.5],
  },
  modeLabelActive: {
    color: colors.primary[600],
  },
  modeLabelHard: {
    color: '#E76F51',
  },
  modeHint: {
    fontSize: fontSize.xs,
    color:    colors.text.tertiary,
  },

  createBtn: {
    marginTop:       spacing[6],
    paddingVertical: spacing[4],
    borderRadius:    borderRadius.xl,
    backgroundColor: colors.primary[500],
    alignItems:      'center',
    ...shadows.md,
  },
  createBtnDisabled: {
    backgroundColor: colors.neutral[200],
    ...shadows.none,
  },
  createLabel: {
    fontSize:   fontSize.base,
    fontWeight: fontWeight.bold,
    color:      colors.white,
  },
});
