import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import theme from '@/theme';

interface ScreenHeaderProps {
  title:    string;
  subtitle?: string;
}

export default function ScreenHeader({ title, subtitle }: ScreenHeaderProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.container, { paddingTop: insets.top + theme.spacing[3] }]}>
      <Text style={styles.title}>{title}</Text>
      {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: theme.spacing[5],
    paddingBottom:     theme.spacing[4],
    backgroundColor:   theme.colors.background,
  },
  title: {
    fontSize:   theme.fontSize['3xl'],
    fontWeight: '700',
    color:      theme.colors.text.primary,
  },
  subtitle: {
    fontSize:   theme.fontSize.md,
    color:      theme.colors.text.secondary,
    marginTop:  theme.spacing[1],
  },
});
