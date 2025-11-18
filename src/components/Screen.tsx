import { ReactNode } from 'react';
import { ScrollView, ScrollViewProps, StyleSheet, View } from 'react-native';
import { palette } from '@/theme/colors';
import { spacing } from '@/theme/layout';

interface ScreenProps extends ScrollViewProps {
  children: ReactNode;
}

export function Screen({ children, contentContainerStyle, ...rest }: ScreenProps) {
  return (
    <View style={styles.wrapper}>
      <ScrollView
        {...rest}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.content, contentContainerStyle]}
      >
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: palette.background,
  },
  content: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.lg,
    gap: spacing.md,
  },
});
