import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { palette } from '@/theme/colors';
import { spacing, typography } from '@/theme/layout';

interface ListRowProps {
  title: string;
  subtitle?: string;
  meta?: string;
  icon?: ReactNode;
  right?: ReactNode;
}

export function ListRow({ title, subtitle, meta, icon, right }: ListRowProps) {
  return (
    <View style={styles.container}>
      {icon}
      <View style={styles.textContainer}>
        <Text style={styles.title}>{title}</Text>
        {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
      <View style={styles.metaContainer}>
        {meta && <Text style={styles.meta}>{meta}</Text>}
        {right}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  textContainer: {
    flex: 1,
    gap: spacing.xs,
  },
  title: {
    fontSize: typography.body,
    color: palette.text,
    fontWeight: '600',
  },
  subtitle: {
    fontSize: typography.small,
    color: palette.muted,
  },
  metaContainer: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  meta: {
    fontSize: typography.small,
    color: palette.muted,
  },
});
