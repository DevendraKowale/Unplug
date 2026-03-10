import React from 'react';
import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { OnboardingParamList } from '../../navigation/types';
import { useOnboarding } from './OnboardingContext';
import OnboardingLayout from './components/OnboardingLayout';
import ChipSelect from './components/ChipSelect';
import CustomSlider from './components/CustomSlider';
import { colors, spacing, fontSize, fontWeight } from '../../theme';

type Props = NativeStackScreenProps<OnboardingParamList, 'Screen2UsageHabits'>;

const APP_OPTIONS = [
  'Instagram', 'TikTok', 'YouTube', 'Twitter / X',
  'Reddit', 'Gaming', 'News', 'Other',
];

export default function Screen2UsageHabits({ navigation }: Props) {
  const { data, setDailyPhoneHours, toggleFrequentApp } = useOnboarding();
  const { width } = useWindowDimensions();
  const sliderWidth = width - spacing[6] * 2;

  return (
    <OnboardingLayout
      step={2}
      title="Your current habits"
      subtitle="Help us understand how you use your phone so we can set a realistic baseline."
      onBack={() => navigation.goBack()}
      onNext={() => navigation.navigate('Screen3GoalSetting')}
      nextDisabled={data.frequentApps.length === 0}
    >
      {/* Phone usage slider */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionLabel}>Daily phone usage</Text>
          <Text style={styles.valueDisplay}>
            {data.dailyPhoneHours}h
          </Text>
        </View>
        <CustomSlider
          min={1}
          max={12}
          step={1}
          value={data.dailyPhoneHours}
          onChange={setDailyPhoneHours}
          width={sliderWidth}
          label={(v) => `${v}h`}
        />
      </View>

      {/* App multi-select */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>
          Which apps do you use most?
        </Text>
        <Text style={styles.sectionHint}>Select all that apply</Text>
        <View style={styles.chipContainer}>
          <ChipSelect
            options={APP_OPTIONS}
            selected={data.frequentApps}
            onToggle={toggleFrequentApp}
          />
        </View>
      </View>
    </OnboardingLayout>
  );
}

const styles = StyleSheet.create({
  section: {
    marginBottom: spacing[8],
  },
  sectionHeader: {
    flexDirection:  'row',
    justifyContent: 'space-between',
    alignItems:     'baseline',
    marginBottom:   spacing[5],
  },
  sectionLabel: {
    fontSize:   fontSize.md,
    fontWeight: fontWeight.semibold,
    color:      colors.text.primary,
    marginBottom: spacing[1],
  },
  sectionHint: {
    fontSize:     fontSize.sm,
    color:        colors.text.tertiary,
    marginBottom: spacing[4],
    marginTop:    -spacing[1],
  },
  valueDisplay: {
    fontSize:   fontSize.xl,
    fontWeight: fontWeight.bold,
    color:      colors.primary[500],
  },
  chipContainer: {
    marginTop: spacing[2],
  },
});
