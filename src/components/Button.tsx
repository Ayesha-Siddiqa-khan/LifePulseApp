import { ReactNode } from 'react';
import { Pressable, PressableProps, StyleSheet, Text } from 'react-native';
import { palette } from '@/theme/colors';
import { spacing, typography } from '@/theme/layout';

type Variant = 'primary' | 'secondary' | 'ghost';

interface ButtonProps extends Omit<PressableProps, 'style'> {
  label: string;
  variant?: Variant;
  icon?: ReactNode;
}

export function Button({ label, variant = 'primary', icon, ...rest }: ButtonProps) {
  return (
    <Pressable style={({ pressed }) => [styles.base, styles[variant], pressed && styles.pressed]} {...rest}>
      {icon}
      <Text style={[styles.text, styles[`${variant}Text`]]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: 999,
    gap: spacing.xs,
  },
  primary: {
    backgroundColor: palette.primary,
  },
  secondary: {
    backgroundColor: palette.primarySoft,
  },
  ghost: {
    backgroundColor: 'transparent',
  },
  text: {
    fontSize: typography.body,
    fontWeight: '600',
  },
  primaryText: {
    color: '#fff',
  },
  secondaryText: {
    color: palette.primary,
  },
  ghostText: {
    color: palette.muted,
  },
  pressed: {
    opacity: 0.7,
  },
});
