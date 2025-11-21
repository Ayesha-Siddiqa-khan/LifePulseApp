import { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, ScrollViewProps, StyleSheet, View } from 'react-native';
import { palette } from '@/theme/colors';
import { spacing } from '@/theme/layout';

interface ScreenProps extends ScrollViewProps {
  children: ReactNode;
}

export function Screen({ children, contentContainerStyle, ...rest }: ScreenProps) {
  return (
    <KeyboardAvoidingView
      style={styles.wrapper}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 16}
    >
      <ScrollView
        {...rest}
        contentInsetAdjustmentBehavior="automatic"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentInset={{ bottom: spacing.xl }}
        contentContainerStyle={[styles.content, contentContainerStyle, { paddingBottom: spacing.xl * 2 }]}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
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
