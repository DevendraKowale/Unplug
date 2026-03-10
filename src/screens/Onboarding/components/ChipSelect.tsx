/**
 * ChipSelect — a horizontal-wrapping multi-select chip group.
 * Pass an array of option strings and a set of selected values.
 */

import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { colors, spacing, borderRadius, fontSize, fontWeight } from '../../../theme';

interface Props {
  options:   string[];
  selected:  string[];
  onToggle:  (option: string) => void;
  /** Wrap in a ScrollView when there are many options. Default: false. */
  scrollable?: boolean;
}

export default function ChipSelect({ options, selected, onToggle, scrollable = false }: Props) {
  const chips = (
    <View style={styles.wrap}>
      {options.map((opt) => {
        const isSelected = selected.includes(opt);
        return (
          <TouchableOpacity
            key={opt}
            activeOpacity={0.75}
            onPress={() => onToggle(opt)}
            style={[styles.chip, isSelected && styles.chipSelected]}
          >
            <Text style={[styles.label, isSelected && styles.labelSelected]}>
              {opt}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  if (scrollable) {
    return <ScrollView showsVerticalScrollIndicator={false}>{chips}</ScrollView>;
  }
  return chips;
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection:  'row',
    flexWrap:       'wrap',
    gap:            spacing[2],
  },
  chip: {
    paddingHorizontal: spacing[4],
    paddingVertical:   spacing[2],
    borderRadius:      borderRadius.full,
    borderWidth:       1.5,
    borderColor:       colors.neutral[300],
    backgroundColor:   colors.surface,
  },
  chipSelected: {
    borderColor:     colors.primary[500],
    backgroundColor: colors.primary[50],
  },
  label: {
    fontSize:   fontSize.base,
    fontWeight: fontWeight.medium,
    color:      colors.text.secondary,
  },
  labelSelected: {
    color: colors.primary[600],
  },
});
