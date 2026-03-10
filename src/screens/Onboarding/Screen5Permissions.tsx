/**
 * Screen 5 — Permissions
 *
 * Android: UsageStats permission card with explanation and deep-link button.
 * iOS:     Placeholder card explaining the manual ScreenTime setup steps.
 *
 * On "Done" (or "Skip for now"): commits all onboarding data to userStore
 * then the RootNavigator automatically switches to Tabs (hasOnboarded = true).
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  ActivityIndicator,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { OnboardingParamList } from '../../navigation/types';
import { useOnboarding } from './OnboardingContext';
import OnboardingLayout from './components/OnboardingLayout';
import { useUserStore } from '../../store/userStore';
import { ScreenTimeService } from '../../services/screenTimeService';
import {
  colors, spacing, fontSize, fontWeight, borderRadius, shadows,
} from '../../theme';

type Props = NativeStackScreenProps<OnboardingParamList, 'Screen5Permissions'>;

export default function Screen5Permissions({ navigation }: Props) {
  const { data } = useOnboarding();
  const setOnboardingAnswers = useUserStore((s) => s.setOnboardingAnswers);

  const [permGranted,   setPermGranted]   = useState(false);
  const [checkingPerm,  setCheckingPerm]  = useState(false);

  // ── Commit all answers and mark onboarding complete ────────────────────────
  const finishOnboarding = () => {
    setOnboardingAnswers({
      displayName:  '',                          // no name screen yet
      frequentApps: data.frequentApps,
      motivations:  data.motivations,
      dailyGoal: {
        maxScreenTimeMinutes: data.dailyScreenTimeHours * 60,
        offlineTargetMinutes: Math.round(data.dailyScreenTimeHours * 60 * 0.5),
        focusSessionTarget:   2,
      },
    });
    // RootNavigator reads hasOnboarded reactively — no explicit navigate needed.
  };

  // ── Android: request / verify UsageStats permission ───────────────────────
  const handleRequestPermission = async () => {
    setCheckingPerm(true);
    try {
      const already = await ScreenTimeService.hasUsagePermission();
      if (already) {
        setPermGranted(true);
      } else {
        await ScreenTimeService.openUsageSettings();
        // User returns from Settings — check again
        const granted = await ScreenTimeService.hasUsagePermission();
        setPermGranted(granted);
      }
    } finally {
      setCheckingPerm(false);
    }
  };

  return (
    <OnboardingLayout
      step={5}
      title="One last step"
      subtitle="Grant the permissions UnPlug needs to track and block apps."
      onBack={() => navigation.goBack()}
      onNext={finishOnboarding}
      nextLabel={permGranted ? "Let's go! 🌿" : 'Skip for now'}
    >
      {Platform.OS === 'android' ? (
        <AndroidPermissionCard
          granted={permGranted}
          checking={checkingPerm}
          onRequest={handleRequestPermission}
        />
      ) : (
        <IosPermissionCard />
      )}

      <View style={styles.skipNote}>
        <Text style={styles.skipText}>
          You can always enable permissions later in Settings → App Permissions.
        </Text>
      </View>
    </OnboardingLayout>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Android card
// ─────────────────────────────────────────────────────────────────────────────

interface AndroidCardProps {
  granted:   boolean;
  checking:  boolean;
  onRequest: () => void;
}

function AndroidPermissionCard({ granted, checking, onRequest }: AndroidCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.cardIcon}>
        <Text style={styles.cardEmoji}>{granted ? '✅' : '📊'}</Text>
      </View>
      <Text style={styles.cardTitle}>Usage Access</Text>
      <Text style={styles.cardBody}>
        UnPlug needs <Text style={styles.bold}>Usage Access</Text> to see how much time
        you spend in each app. This data never leaves your device.
      </Text>

      <View style={styles.stepList}>
        {ANDROID_STEPS.map((s, i) => (
          <View key={i} style={styles.stepRow}>
            <View style={styles.stepBadge}>
              <Text style={styles.stepBadgeText}>{i + 1}</Text>
            </View>
            <Text style={styles.stepText}>{s}</Text>
          </View>
        ))}
      </View>

      {!granted ? (
        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.permBtn}
          onPress={onRequest}
          disabled={checking}
        >
          {checking ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.permBtnLabel}>Open Usage Access settings</Text>
          )}
        </TouchableOpacity>
      ) : (
        <View style={styles.grantedBadge}>
          <Text style={styles.grantedText}>Permission granted ✓</Text>
        </View>
      )}
    </View>
  );
}

const ANDROID_STEPS = [
  'Tap "Open Usage Access settings" below.',
  'Find UnPlug in the list.',
  'Toggle "Allow usage tracking" on.',
  'Return to UnPlug.',
];

// ─────────────────────────────────────────────────────────────────────────────
//  iOS card
// ─────────────────────────────────────────────────────────────────────────────

function IosPermissionCard() {
  return (
    <View style={styles.card}>
      <View style={styles.cardIcon}>
        <Text style={styles.cardEmoji}>📱</Text>
      </View>
      <Text style={styles.cardTitle}>Screen Time (iOS)</Text>
      <Text style={styles.cardBody}>
        Full per-app tracking requires the{' '}
        <Text style={styles.bold}>Screen Time Framework</Text> (FamilyControls
        entitlement). This feature is coming in a future update.{'\n\n'}
        In the meantime, UnPlug uses estimated usage data and all other
        features — focus sessions, challenges, and blocking — work fully.
      </Text>
      <View style={styles.iosBadge}>
        <Text style={styles.iosBadgeText}>
          No action needed — you're all set! 🎉
        </Text>
      </View>
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  Styles
// ─────────────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius:    borderRadius['2xl'],
    padding:         spacing[6],
    ...shadows.sm,
  },
  cardIcon: {
    width:           56,
    height:          56,
    borderRadius:    borderRadius.xl,
    backgroundColor: colors.primary[50],
    alignItems:      'center',
    justifyContent:  'center',
    marginBottom:    spacing[4],
  },
  cardEmoji: {
    fontSize: 28,
  },
  cardTitle: {
    fontSize:     fontSize.xl,
    fontWeight:   fontWeight.bold,
    color:        colors.text.primary,
    marginBottom: spacing[2],
  },
  cardBody: {
    fontSize:     fontSize.base,
    color:        colors.text.secondary,
    lineHeight:   fontSize.base * 1.65,
    marginBottom: spacing[5],
  },
  bold: {
    fontWeight: fontWeight.semibold,
    color:      colors.text.primary,
  },

  stepList: {
    gap:          spacing[3],
    marginBottom: spacing[5],
  },
  stepRow: {
    flexDirection: 'row',
    alignItems:    'flex-start',
    gap:           spacing[3],
  },
  stepBadge: {
    width:           24,
    height:          24,
    borderRadius:    12,
    backgroundColor: colors.primary[100],
    alignItems:      'center',
    justifyContent:  'center',
    marginTop:       1,
  },
  stepBadgeText: {
    fontSize:   fontSize.sm,
    fontWeight: fontWeight.bold,
    color:      colors.primary[600],
  },
  stepText: {
    flex:       1,
    fontSize:   fontSize.base,
    color:      colors.text.secondary,
    lineHeight: fontSize.base * 1.5,
  },

  permBtn: {
    backgroundColor: colors.primary[500],
    borderRadius:    borderRadius.lg,
    paddingVertical: spacing[3.5],
    alignItems:      'center',
    ...shadows.sm,
  },
  permBtnLabel: {
    fontSize:   fontSize.base,
    fontWeight: fontWeight.semibold,
    color:      colors.white,
  },

  grantedBadge: {
    backgroundColor: colors.primary[50],
    borderRadius:    borderRadius.lg,
    paddingVertical: spacing[3],
    alignItems:      'center',
  },
  grantedText: {
    fontSize:   fontSize.base,
    fontWeight: fontWeight.semibold,
    color:      colors.primary[600],
  },

  iosBadge: {
    backgroundColor: colors.accent[50],
    borderRadius:    borderRadius.lg,
    paddingVertical: spacing[3],
    alignItems:      'center',
  },
  iosBadgeText: {
    fontSize:   fontSize.base,
    fontWeight: fontWeight.semibold,
    color:      colors.accent[700],
  },

  skipNote: {
    marginTop:  spacing[6],
    alignItems: 'center',
  },
  skipText: {
    fontSize:   fontSize.sm,
    color:      colors.text.tertiary,
    textAlign:  'center',
    lineHeight: fontSize.sm * 1.6,
  },
});
