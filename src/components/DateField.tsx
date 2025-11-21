import DateTimePicker from '@react-native-community/datetimepicker';
import { formatISO, parseISO } from 'date-fns';
import { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { formatDate } from '@/utils/date';
import { palette } from '@/theme/colors';
import { radii, spacing, typography } from '@/theme/layout';

interface DateFieldProps {
  label: string;
  value?: string;
  placeholder?: string;
  onChange: (value: string) => void;
}

export function DateField({ label, value, placeholder = 'dd-mm-yyyy', onChange }: DateFieldProps) {
  const [showPicker, setShowPicker] = useState(false);

  const displayValue = value ? formatDate(value) : placeholder;
  const currentDate = useMemo(() => {
    if (!value) return new Date();
    try {
      return parseISO(value);
    } catch {
      return new Date();
    }
  }, [value]);

  const handleChange = (_event: any, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setShowPicker(false);
    }
    if (!selectedDate) return;
    const iso = formatISO(selectedDate, { representation: 'date' });
    onChange(iso);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <Pressable style={styles.input} onPress={() => setShowPicker(true)}>
        <Text style={[styles.value, !value && styles.placeholder]}>{displayValue}</Text>
      </Pressable>
      {showPicker && (
        <DateTimePicker
          mode="date"
          display="default"
          value={currentDate}
          onChange={handleChange}
          style={styles.picker}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.sm,
  },
  label: {
    fontSize: typography.small,
    fontWeight: '600',
    color: palette.muted,
    marginBottom: spacing.xs,
  },
  input: {
    backgroundColor: '#fff',
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: palette.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    justifyContent: 'center',
  },
  value: {
    fontSize: typography.body,
    color: palette.text,
  },
  placeholder: {
    color: palette.muted,
  },
  picker: {
    alignSelf: Platform.OS === 'ios' ? 'flex-start' : 'center',
  },
});
