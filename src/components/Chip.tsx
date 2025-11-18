import { ReactNode } from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { palette } from '@/theme/colors';
import { spacing, typography } from '@/theme/layout';

interface ChipProps {
  label: string;
  icon?: ReactNode;
  tone?: 'default' | 'success' | 'warning' | 'danger' | 'info';
  style?: ViewStyle;
}

export function Chip({ label, icon, tone = 'default', style }: ChipProps) {
  return (
    <View style={[styles.base, styles[tone], style]}>
      {icon}
      <Text style={[styles.text, styles[`${tone}Text`]]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: 999,
    backgroundColor: palette.mutedSurface,
  },
  text: {
    fontSize: typography.small,
    fontWeight: '500',
    color: palette.text,
  },
  default: {
    backgroundColor: palette.mutedSurface,
  },
  success: {
    backgroundColor: '#e7f6f0',
  },
  warning: {
    backgroundColor: '#fff4e0',
  },
  danger: {
    backgroundColor: '#ffe8ec',
  },
  info: {
    backgroundColor: '#e7f2ff',
  },
  successText: {
    color: palette.success,
  },
  warningText: {
    color: palette.warning,
  },
  dangerText: {
    color: palette.danger,
  },
  infoText: {
    color: palette.info,
  },
  defaultText: {
    color: palette.muted,
  },
});
