import React from 'react';
import { View, ViewProps, StyleSheet } from 'react-native';
import theme from '@/theme';

interface CardProps extends ViewProps {
  padded?: boolean;
}

export default function Card({ padded = true, style, children, ...rest }: CardProps) {
  return (
    <View style={[styles.card, padded && styles.padded, style]} {...rest}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius:    theme.borderRadius.xl,
    ...theme.shadows.sm,
  },
  padded: {
    padding: theme.spacing[4],
  },
});
