import { ReactNode } from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { palette } from '@/theme/colors';
import { spacing, typography } from '@/theme/layout';

interface SectionHeadingProps {
  title: string;
  action?: ReactNode;
  style?: ViewStyle;
}

export function SectionHeading({ title, action, style }: SectionHeadingProps) {
  return (
    <View style={[styles.container, style]}>
      <Text style={styles.title}>{title}</Text>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  title: {
    fontSize: typography.subheading,
    fontWeight: '600',
    color: palette.text,
  },
});
