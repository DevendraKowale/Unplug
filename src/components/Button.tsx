import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacityProps,
  ViewStyle,
  TextStyle,
} from 'react-native';
import theme from '@/theme';

type Variant = 'primary' | 'secondary' | 'ghost';
type Size    = 'sm' | 'md' | 'lg';

interface ButtonProps extends TouchableOpacityProps {
  label:    string;
  variant?: Variant;
  size?:    Size;
  loading?: boolean;
}

export default function Button({
  label,
  variant = 'primary',
  size    = 'md',
  loading = false,
  style,
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <TouchableOpacity
      style={[styles.base, styles[variant], styles[`size_${size}`], disabled && styles.disabled, style as ViewStyle]}
      activeOpacity={0.75}
      disabled={disabled || loading}
      {...rest}
    >
      {loading
        ? <ActivityIndicator color={variant === 'primary' ? theme.colors.white : theme.colors.primary[500]} />
        : <Text style={[styles.label, styles[`label_${variant}`], styles[`labelSize_${size}`]]}>{label}</Text>
      }
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems:     'center',
    justifyContent: 'center',
    borderRadius:   theme.borderRadius.full,
  },
  // variants
  primary: {
    backgroundColor: theme.colors.primary[500],
  },
  secondary: {
    backgroundColor: theme.colors.primary[100],
  },
  ghost: {
    backgroundColor: theme.colors.transparent,
    borderWidth:     1.5,
    borderColor:     theme.colors.primary[500],
  },
  disabled: { opacity: 0.45 },

  // sizes
  size_sm: { paddingVertical: theme.spacing[2],   paddingHorizontal: theme.spacing[4] },
  size_md: { paddingVertical: theme.spacing[3],   paddingHorizontal: theme.spacing[6] },
  size_lg: { paddingVertical: theme.spacing[3.5], paddingHorizontal: theme.spacing[8] },

  // label
  label:          { fontWeight: '600' },
  label_primary:  { color: theme.colors.white },
  label_secondary:{ color: theme.colors.primary[600] },
  label_ghost:    { color: theme.colors.primary[500] },

  labelSize_sm: { fontSize: theme.fontSize.sm },
  labelSize_md: { fontSize: theme.fontSize.md },
  labelSize_lg: { fontSize: theme.fontSize.lg },
});
