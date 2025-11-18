import { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { FormField } from '@/components/FormField';
import { Screen } from '@/components/Screen';
import { SectionHeading } from '@/components/SectionHeading';
import { useLifePulse } from '@/hooks/useLifePulse';
import { palette } from '@/theme/colors';
import { spacing, typography } from '@/theme/layout';
import { formatDate, todayISO } from '@/utils/date';

export default function HealthScreen() {
  const { cycles, addCycle } = useLifePulse();
  const [startDate, setStartDate] = useState(todayISO());
  const [endDate, setEndDate] = useState('');
  const [notes, setNotes] = useState('');

  const { averageLength, prediction, regularity } = useMemo(() => getCycleInsights(cycles), [cycles]);

  const handleSubmit = async () => {
    if (!startDate) {
      Alert.alert('Missing date', 'Please provide a start date.');
      return;
    }
    await addCycle({
      startDate,
      endDate: endDate || undefined,
      notes: notes.trim() || undefined,
    });
    setStartDate(todayISO());
    setEndDate('');
    setNotes('');
  };

  const sortedCycles = [...cycles].sort((a, b) => b.start_date.localeCompare(a.start_date));

  return (
    <Screen>
      <SectionHeading title="Log cycle" />
      <Card>
        <FormField label="Start date" value={startDate} onChangeText={setStartDate} />
        <FormField
          label="End date"
          value={endDate}
          onChangeText={setEndDate}
          placeholder="Optional"
          autoCapitalize="none"
        />
        <FormField label="Notes" value={notes} onChangeText={setNotes} placeholder="Cramps, cravings, etc." />
        <Button label="Save cycle" onPress={handleSubmit} />
      </Card>

      <SectionHeading title="Insights" />
      <Card>
        {averageLength ? (
          <>
            <View style={styles.insightRow}>
              <Text style={styles.insightLabel}>Average length</Text>
              <Text style={styles.insightValue}>{averageLength} days</Text>
            </View>
            <View style={styles.insightRow}>
              <Text style={styles.insightLabel}>Regularity</Text>
              <Text style={styles.insightValue}>{regularity}</Text>
            </View>
            {prediction && (
              <View style={styles.insightRow}>
                <Text style={styles.insightLabel}>Next cycle prediction</Text>
                <Text style={[styles.insightValue, styles.highlight]}>{prediction}</Text>
              </View>
            )}
          </>
        ) : (
          <EmptyState title="Need more data" description="Log at least two cycles to unlock insights." />
        )}
      </Card>

      <SectionHeading title="History" />
      <Card>
        {sortedCycles.length ? (
          sortedCycles.map((cycle) => (
            <View key={cycle.id} style={styles.cycleRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{formatDate(cycle.start_date)}</Text>
                {cycle.end_date && <Text style={styles.muted}>Ended {formatDate(cycle.end_date)}</Text>}
                {cycle.notes && <Text style={styles.notes}>{cycle.notes}</Text>}
              </View>
              {cycle.end_date && (
                <Text style={styles.duration}>
                  {differenceInCalendarDays(parseISO(cycle.end_date), parseISO(cycle.start_date)) + 1} days
                </Text>
              )}
            </View>
          ))
        ) : (
          <EmptyState title="No logs yet" description="Track start/end dates to unlock cycle insights." />
        )}
      </Card>
    </Screen>
  );
}

function getCycleInsights(cycles: { start_date: string; end_date?: string | null }[]) {
  if (cycles.length < 2) {
    return { averageLength: undefined, prediction: undefined, regularity: 'Collecting data' };
  }
  const ordered = [...cycles].sort((a, b) => b.start_date.localeCompare(a.start_date));
  const diffs: number[] = [];
  for (let i = 0; i < ordered.length - 1; i += 1) {
    const current = parseISO(ordered[i].start_date);
    const next = parseISO(ordered[i + 1].start_date);
    diffs.push(differenceInCalendarDays(current, next));
  }
  const averageLength = Math.round(diffs.reduce((sum, diff) => sum + diff, 0) / diffs.length);
  const variance =
    diffs.reduce((sum, diff) => sum + Math.pow(diff - averageLength, 2), 0) / Math.max(1, diffs.length - 1);
  const regularity = variance < 4 ? 'Consistent' : variance < 9 ? 'Mostly steady' : 'Irregular';
  const prediction = format(addDays(parseISO(ordered[0].start_date), averageLength), 'MMM d');
  return { averageLength, prediction, regularity };
}

const styles = StyleSheet.create({
  insightRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  insightLabel: {
    color: palette.muted,
    fontSize: typography.body,
  },
  insightValue: {
    fontWeight: '700',
    color: palette.text,
  },
  highlight: {
    color: palette.primary,
  },
  cycleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.border,
    gap: spacing.sm,
  },
  title: {
    fontSize: typography.body,
    fontWeight: '600',
    color: palette.text,
  },
  muted: {
    fontSize: typography.small,
    color: palette.muted,
  },
  notes: {
    fontSize: typography.small,
    color: palette.text,
    marginTop: spacing.xs,
  },
  duration: {
    fontWeight: '700',
    color: palette.primary,
  },
});
