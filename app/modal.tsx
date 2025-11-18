import { StatusBar } from 'expo-status-bar';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { palette } from '@/theme/colors';
import { spacing, typography } from '@/theme/layout';

const tips = [
  'Use the Dashboard tab to understand tasks, bills, and dues at a glance.',
  'Every module writes to local SQLite, so your data stays on device.',
  'Log at least two cycles for predictions and insights to unlock.',
  'Set due dates on goals to unlock smart reminders on the dashboard.',
];

export default function ModalScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>LifePulse tips</Text>
      {tips.map((tip) => (
        <Text key={tip} style={styles.tip}>
          • {tip}
        </Text>
      ))}
      <StatusBar style={Platform.OS === 'ios' ? 'light' : 'auto'} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: palette.background,
    padding: spacing.lg,
  },
  title: {
    fontSize: typography.subheading,
    fontWeight: '700',
    color: palette.text,
    marginBottom: spacing.md,
  },
  tip: {
    fontSize: typography.body,
    color: palette.muted,
    marginBottom: spacing.sm,
  },
});
