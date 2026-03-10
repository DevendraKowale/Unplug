import React from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { OnboardingParamList } from '../../navigation/types';
import { useOnboarding } from './OnboardingContext';
import OnboardingLayout from './components/OnboardingLayout';
import ChipSelect from './components/ChipSelect';
import { colors, spacing, fontSize, fontWeight, borderRadius } from '../../theme';

type Props = NativeStackScreenProps<OnboardingParamList, 'Screen3GoalSetting'>;

const GOAL_OPTIONS = [
  'Better sleep',
  'More focus',
  'Less anxiety',
  'More presence',
  'Reduce social media',
  'Break phone addiction',
];

export default function Screen3GoalSetting({ navigation }: Props) {
  const { data, toggleMotivation, setCustomGoal } = useOnboarding();
  const hasSelection = data.motivations.length > 0 || data.customGoal.trim().length > 0;

  return (
    <OnboardingLayout
      step={3}
      title="What do you want to achieve?"
      subtitle="Choose everything that resonates. Your goals shape your daily challenges."
      onBack={() => navigation.goBack()}
      onNext={() => navigation.navigate('Screen4DailyTarget')}
      nextDisabled={!hasSelection}
    >
      <ChipSelect
        options={GOAL_OPTIONS}
        selected={data.motivations}
        onToggle={toggleMotivation}
      />

      <View style={styles.customSection}>
        <Text style={styles.customLabel}>Something else? (optional)</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Spend more time reading…"
          placeholderTextColor={colors.text.tertiary}
          value={data.customGoal}
          onChangeText={setCustomGoal}
          multiline
          maxLength={200}
          returnKeyType="done"
          blurOnSubmit
        />
        {data.customGoal.length > 0 && (
          <Text style={styles.charCount}>{data.customGoal.length} / 200</Text>
        )}
      </View>

      {/* Motivational nudge */}
      <View style={styles.nudgeCard}>
        <Text style={styles.nudgeEmoji}>💡</Text>
        <Text style={styles.nudgeText}>
          People with a clear intention are 3× more likely to stick to their goals.
        </Text>
      </View>
    </OnboardingLayout>
  );
}

const styles = StyleSheet.create({
  customSection: {
    marginTop: spacing[8],
  },
  customLabel: {
    fontSize:     fontSize.base,
    fontWeight:   fontWeight.semibold,
    color:        colors.text.secondary,
    marginBottom: spacing[2],
  },
  input: {
    borderWidth:       1.5,
    borderColor:       colors.neutral[300],
    borderRadius:      borderRadius.lg,
    padding:           spacing[4],
    fontSize:          fontSize.base,
    color:             colors.text.primary,
    backgroundColor:   colors.surface,
    minHeight:         80,
    textAlignVertical: 'top',
  },
  charCount: {
    marginTop: spacing[1],
    fontSize:  fontSize.xs,
    color:     colors.text.tertiary,
    textAlign: 'right',
  },
  nudgeCard: {
    flexDirection:   'row',
    alignItems:      'flex-start',
    gap:             spacing[3],
    marginTop:       spacing[8],
    backgroundColor: colors.primary[50],
    borderRadius:    borderRadius.lg,
    padding:         spacing[4],
  },
  nudgeEmoji: {
    fontSize: 18,
  },
  nudgeText: {
    flex:       1,
    fontSize:   fontSize.sm,
    color:      colors.primary[700],
    lineHeight: fontSize.sm * 1.6,
  },
});
