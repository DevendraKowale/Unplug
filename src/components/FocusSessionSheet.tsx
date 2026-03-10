/**
 * FocusSessionSheet
 *
 * Install dependency before using:
 *   npx expo install @gorhom/bottom-sheet
 *
 * Bottom sheet that lets the user configure and launch a focus session.
 *
 * Usage:
 *   const sheetRef = useRef<BottomSheet>(null);
 *   <FocusSessionSheet ref={sheetRef} onSessionStarted={() => navigation.navigate('ActiveSession')} />
 *   sheetRef.current?.expand();
 */

import React, {
  forwardRef,
  useCallback,
  useMemo,
  useState,
  useImperativeHandle,
  useRef,
} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  Switch,
  ScrollView,
  StyleSheet,
  Keyboard,
  Platform,
} from 'react-native';
import BottomSheet, {
  BottomSheetView,
  BottomSheetBackdrop,
  BottomSheetScrollView,
} from '@gorhom/bottom-sheet';
import type { BottomSheetDefaultBackdropProps } from '@gorhom/bottom-sheet/lib/typescript/components/bottomSheetBackdrop/types';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useUserStore } from '../store/userStore';
import { useBlockStore, FocusMode, FOCUS_MODE_LABELS, FOCUS_MODE_DEFAULTS } from '../store/blockStore';
import type { BlockMode } from '../store/blockingStore';
import { mindfulPromptService } from '../services/mindfulPromptService';
import type { RootStackParamList } from '../navigation/types';
import { colors, spacing, fontSize, fontWeight, borderRadius, shadows } from '../theme';

// ─────────────────────────────────────────────────────────────────────────────
//  Constants
// ─────────────────────────────────────────────────────────────────────────────

const DURATION_PRESETS: { label: string; ms: number }[] = [
  { label: '15 min', ms: 15 * 60_000 },
  { label: '30 min', ms: 30 * 60_000 },
  { label: '1 hr',   ms: 60 * 60_000 },
  { label: '2 hr',   ms: 120 * 60_000 },
  { label: 'Custom', ms: 0 },
];

// These match the permanent whitelist in UnPlugAccessibilityService.kt
const ALWAYS_ALLOWED = ['Phone', 'SMS / Messages', 'Emergency'];

// Apps shown in the selector when the user has none selected during onboarding.
const FALLBACK_APPS = [
  'Instagram', 'TikTok', 'YouTube', 'Twitter / X',
  'Reddit', 'Facebook', 'Snapchat', 'Gaming',
];

// ─────────────────────────────────────────────────────────────────────────────
//  Public handle (for calling sheet from parent)
// ─────────────────────────────────────────────────────────────────────────────

export interface FocusSessionSheetHandle {
  expand: () => void;
  close:  () => void;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Props
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  onSessionStarted?: () => void;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Component
// ─────────────────────────────────────────────────────────────────────────────

const FocusSessionSheet = forwardRef<FocusSessionSheetHandle, Props>(
  ({ onSessionStarted }, ref) => {
    const sheetRef = useRef<BottomSheet>(null);
    const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

    // ── Expose handle ──────────────────────────────────────────────────────
    useImperativeHandle(ref, () => ({
      expand: () => sheetRef.current?.expand(),
      close:  () => sheetRef.current?.close(),
    }));

    // ── Store access ───────────────────────────────────────────────────────
    const frequentApps = useUserStore((s) => s.frequentApps);
    const startSession = useBlockStore((s) => s.startSession);

    // ── Local state ────────────────────────────────────────────────────────
    const appOptions = frequentApps.length > 0 ? frequentApps : FALLBACK_APPS;

    const [selectedPresetMs, setSelectedPresetMs] = useState(30 * 60_000);
    const [isCustom,         setIsCustom]         = useState(false);
    const [customMinutes,    setCustomMinutes]     = useState('45');
    const [blockMode,        setBlockMode]         = useState<BlockMode>('gentle');
    const [allApps,          setAllApps]           = useState(false);
    const [selectedApps,     setSelectedApps]      = useState<Set<string>>(new Set(appOptions));

    // ── Derived ────────────────────────────────────────────────────────────
    const plannedMs = useMemo(() => {
      if (isCustom) {
        const mins = parseInt(customMinutes, 10);
        return isNaN(mins) || mins < 1 ? 30 * 60_000 : mins * 60_000;
      }
      return selectedPresetMs;
    }, [isCustom, selectedPresetMs, customMinutes]);

    const blockedPackages = allApps
      ? appOptions
      : Array.from(selectedApps);

    // ── Handlers ───────────────────────────────────────────────────────────

    const handlePresetPress = (ms: number, isCustomPreset: boolean) => {
      setIsCustom(isCustomPreset);
      if (!isCustomPreset) setSelectedPresetMs(ms);
    };

    const toggleApp = (app: string) => {
      setSelectedApps((prev) => {
        const next = new Set(prev);
        next.has(app) ? next.delete(app) : next.add(app);
        return next;
      });
    };

    const handleAllAppsToggle = (val: boolean) => {
      setAllApps(val);
      if (val) setSelectedApps(new Set(appOptions));
    };

    const handleStart = () => {
      Keyboard.dismiss();
      const sessionConfig = {
        mode:              isCustom ? 'custom' : modeFromMs(selectedPresetMs) as FocusMode,
        plannedDurationMs: plannedMs,
        blockedPackages,
        blockMode,
      };
      // Store the pending action — MindfulPromptScreen will call it on "Begin Session"
      mindfulPromptService.setPendingAction(() => {
        startSession(sessionConfig);
        onSessionStarted?.();
      });
      sheetRef.current?.close();
      navigation.navigate('MindfulPrompt', { trigger: 'focusStart' });
    };

    // ── Bottom sheet config ────────────────────────────────────────────────
    const snapPoints = useMemo(() => ['75%', '92%'], []);

    const renderBackdrop = useCallback(
      (props: BottomSheetDefaultBackdropProps) => (
        <BottomSheetBackdrop
          {...props}
          disappearsOnIndex={-1}
          appearsOnIndex={0}
          opacity={0.5}
        />
      ),
      [],
    );

    // ── Render ─────────────────────────────────────────────────────────────
    return (
      <BottomSheet
        ref={sheetRef}
        index={-1}
        snapPoints={snapPoints}
        enablePanDownToClose
        backdropComponent={renderBackdrop}
        handleIndicatorStyle={styles.handle}
        backgroundStyle={styles.sheetBg}
        keyboardBehavior="extend"
      >
        <BottomSheetScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* ── Header ──────────────────────────────────────────────── */}
          <Text style={styles.heading}>Start Focus Session</Text>

          {/* ── Duration presets ────────────────────────────────────── */}
          <SectionLabel>Duration</SectionLabel>
          <View style={styles.presetRow}>
            {DURATION_PRESETS.map((p) => {
              const isCustomPreset = p.ms === 0;
              const active = isCustomPreset ? isCustom : (!isCustom && selectedPresetMs === p.ms);
              return (
                <TouchableOpacity
                  key={p.label}
                  activeOpacity={0.75}
                  style={[styles.preset, active && styles.presetActive]}
                  onPress={() => handlePresetPress(p.ms, isCustomPreset)}
                >
                  <Text style={[styles.presetLabel, active && styles.presetLabelActive]}>
                    {p.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Custom duration input */}
          {isCustom && (
            <View style={styles.customRow}>
              <TextInput
                style={styles.customInput}
                value={customMinutes}
                onChangeText={setCustomMinutes}
                keyboardType="number-pad"
                maxLength={3}
                selectTextOnFocus
                returnKeyType="done"
              />
              <Text style={styles.customUnit}>minutes</Text>
            </View>
          )}

          {/* ── Block mode toggle ────────────────────────────────────── */}
          <SectionLabel>Block mode</SectionLabel>
          <View style={styles.modeRow}>
            <ModeButton
              label="Gentle"
              sublabel="10-sec grace period"
              icon="🌿"
              active={blockMode === 'gentle'}
              onPress={() => setBlockMode('gentle')}
            />
            <ModeButton
              label="Hard"
              sublabel="No override allowed"
              icon="🔒"
              active={blockMode === 'hard'}
              onPress={() => setBlockMode('hard')}
            />
          </View>

          {/* ── App selector ─────────────────────────────────────────── */}
          <SectionLabel>Block apps</SectionLabel>

          {/* All apps toggle */}
          <View style={styles.allAppsRow}>
            <View>
              <Text style={styles.allAppsLabel}>All apps</Text>
              <Text style={styles.allAppsHint}>Block everything on the list</Text>
            </View>
            <Switch
              value={allApps}
              onValueChange={handleAllAppsToggle}
              trackColor={{ false: colors.neutral[200], true: colors.primary[400] }}
              thumbColor={allApps ? colors.primary[600] : colors.neutral[400]}
            />
          </View>

          {/* Per-app checkboxes */}
          {!allApps && (
            <View style={styles.appList}>
              {appOptions.map((app) => {
                const checked = selectedApps.has(app);
                return (
                  <TouchableOpacity
                    key={app}
                    activeOpacity={0.7}
                    style={styles.appRow}
                    onPress={() => toggleApp(app)}
                  >
                    <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                      {checked && <Text style={styles.checkmark}>✓</Text>}
                    </View>
                    <Text style={styles.appName}>{app}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {/* Whitelist note */}
          <View style={styles.whitelistNote}>
            <Text style={styles.whitelistIcon}>📞</Text>
            <Text style={styles.whitelistText}>
              {ALWAYS_ALLOWED.join(', ')} are always allowed, even in Hard mode.
            </Text>
          </View>

          {/* ── Start button ─────────────────────────────────────────── */}
          <TouchableOpacity
            activeOpacity={0.85}
            style={[
              styles.startBtn,
              blockedPackages.length === 0 && styles.startBtnDisabled,
            ]}
            onPress={handleStart}
            disabled={blockedPackages.length === 0}
          >
            <Text style={styles.startBtnLabel}>
              Start Session · {formatDurationMs(plannedMs)}
            </Text>
          </TouchableOpacity>

          {/* bottom spacer for home indicator */}
          <View style={{ height: Platform.OS === 'ios' ? 24 : 8 }} />
        </BottomSheetScrollView>
      </BottomSheet>
    );
  },
);

FocusSessionSheet.displayName = 'FocusSessionSheet';
export default FocusSessionSheet;

// ─────────────────────────────────────────────────────────────────────────────
//  Sub-components
// ─────────────────────────────────────────────────────────────────────────────

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <Text style={styles.sectionLabel}>{children}</Text>;
}

interface ModeButtonProps {
  label:    string;
  sublabel: string;
  icon:     string;
  active:   boolean;
  onPress:  () => void;
}

function ModeButton({ label, sublabel, icon, active, onPress }: ModeButtonProps) {
  return (
    <TouchableOpacity
      activeOpacity={0.75}
      style={[styles.modeBtn, active && styles.modeBtnActive]}
      onPress={onPress}
    >
      <Text style={styles.modeIcon}>{icon}</Text>
      <Text style={[styles.modeBtnLabel, active && styles.modeBtnLabelActive]}>
        {label}
      </Text>
      <Text style={styles.modeBtnSub}>{sublabel}</Text>
    </TouchableOpacity>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Helpers
// ─────────────────────────────────────────────────────────────────────────────

function modeFromMs(ms: number): 'pomodoro' | 'deep_work' | 'custom' {
  if (ms === FOCUS_MODE_DEFAULTS.pomodoro)  return 'pomodoro';
  if (ms === FOCUS_MODE_DEFAULTS.deep_work) return 'deep_work';
  return 'custom';
}

function formatDurationMs(ms: number): string {
  const mins = Math.round(ms / 60_000);
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h} hr` : `${h} hr ${m} min`;
}

// ─────────────────────────────────────────────────────────────────────────────
//  Styles
// ─────────────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  handle: {
    backgroundColor: colors.neutral[300],
    width: 40,
  },
  sheetBg: {
    backgroundColor: colors.surface,
    borderTopLeftRadius:  24,
    borderTopRightRadius: 24,
  },
  content: {
    paddingHorizontal: spacing[6],
    paddingTop:        spacing[2],
    paddingBottom:     spacing[8],
    gap:               spacing[1],
  },

  heading: {
    fontSize:     fontSize['2xl'],
    fontWeight:   fontWeight.bold,
    color:        colors.text.primary,
    marginBottom: spacing[4],
    marginTop:    spacing[2],
  },

  // ── Sections ──
  sectionLabel: {
    fontSize:    fontSize.sm,
    fontWeight:  fontWeight.semibold,
    color:       colors.text.tertiary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop:   spacing[5],
    marginBottom: spacing[3],
  },

  // ── Duration presets ──
  presetRow: {
    flexDirection: 'row',
    flexWrap:      'wrap',
    gap:           spacing[2],
  },
  preset: {
    paddingHorizontal: spacing[4],
    paddingVertical:   spacing[2.5],
    borderRadius:      borderRadius.full,
    borderWidth:       1.5,
    borderColor:       colors.neutral[200],
    backgroundColor:   colors.neutral[50],
  },
  presetActive: {
    borderColor:     colors.primary[500],
    backgroundColor: colors.primary[50],
  },
  presetLabel: {
    fontSize:   fontSize.sm,
    fontWeight: fontWeight.semibold,
    color:      colors.text.secondary,
  },
  presetLabelActive: {
    color: colors.primary[600],
  },
  customRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           spacing[3],
    marginTop:     spacing[3],
  },
  customInput: {
    width:           80,
    height:          48,
    borderWidth:     1.5,
    borderColor:     colors.primary[400],
    borderRadius:    borderRadius.lg,
    textAlign:       'center',
    fontSize:        fontSize.xl,
    fontWeight:      fontWeight.bold,
    color:           colors.text.primary,
    backgroundColor: colors.surface,
  },
  customUnit: {
    fontSize:   fontSize.md,
    color:      colors.text.secondary,
    fontWeight: fontWeight.medium,
  },

  // ── Block mode ──
  modeRow: {
    flexDirection: 'row',
    gap:           spacing[3],
  },
  modeBtn: {
    flex:            1,
    alignItems:      'center',
    paddingVertical: spacing[4],
    borderRadius:    borderRadius.xl,
    borderWidth:     1.5,
    borderColor:     colors.neutral[200],
    backgroundColor: colors.neutral[50],
    gap:             spacing[1],
  },
  modeBtnActive: {
    borderColor:     colors.primary[500],
    backgroundColor: colors.primary[50],
  },
  modeIcon: {
    fontSize:     22,
    marginBottom: spacing[1],
  },
  modeBtnLabel: {
    fontSize:   fontSize.base,
    fontWeight: fontWeight.bold,
    color:      colors.text.secondary,
  },
  modeBtnLabelActive: {
    color: colors.primary[600],
  },
  modeBtnSub: {
    fontSize: fontSize.xs,
    color:    colors.text.tertiary,
    textAlign:'center',
  },

  // ── App selector ──
  allAppsRow: {
    flexDirection:  'row',
    alignItems:     'center',
    justifyContent: 'space-between',
    paddingVertical: spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  allAppsLabel: {
    fontSize:   fontSize.base,
    fontWeight: fontWeight.semibold,
    color:      colors.text.primary,
  },
  allAppsHint: {
    fontSize:  fontSize.xs,
    color:     colors.text.tertiary,
    marginTop: spacing[0.5],
  },
  appList: {
    marginTop: spacing[1],
  },
  appRow: {
    flexDirection:   'row',
    alignItems:      'center',
    gap:             spacing[3],
    paddingVertical: spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  checkbox: {
    width:           22,
    height:          22,
    borderRadius:    borderRadius.sm,
    borderWidth:     2,
    borderColor:     colors.neutral[300],
    alignItems:      'center',
    justifyContent:  'center',
    backgroundColor: colors.surface,
  },
  checkboxChecked: {
    borderColor:     colors.primary[500],
    backgroundColor: colors.primary[500],
  },
  checkmark: {
    fontSize:   12,
    fontWeight: fontWeight.bold,
    color:      colors.white,
    lineHeight: 16,
  },
  appName: {
    fontSize:   fontSize.base,
    fontWeight: fontWeight.medium,
    color:      colors.text.primary,
  },

  // ── Whitelist note ──
  whitelistNote: {
    flexDirection:   'row',
    alignItems:      'flex-start',
    gap:             spacing[3],
    marginTop:       spacing[5],
    backgroundColor: colors.neutral[50],
    borderRadius:    borderRadius.lg,
    padding:         spacing[4],
  },
  whitelistIcon: {
    fontSize: 16,
    marginTop: 1,
  },
  whitelistText: {
    flex:       1,
    fontSize:   fontSize.sm,
    color:      colors.text.secondary,
    lineHeight: fontSize.sm * 1.6,
  },

  // ── Start button ──
  startBtn: {
    marginTop:       spacing[6],
    backgroundColor: colors.primary[500],
    borderRadius:    borderRadius.xl,
    paddingVertical: spacing[4],
    alignItems:      'center',
    ...shadows.md,
  },
  startBtnDisabled: {
    backgroundColor: colors.neutral[300],
  },
  startBtnLabel: {
    fontSize:   fontSize.lg,
    fontWeight: fontWeight.bold,
    color:      colors.white,
  },
});
