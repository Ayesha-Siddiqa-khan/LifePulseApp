import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { FormField } from '@/components/FormField';
import { Screen } from '@/components/Screen';
import { SectionHeading } from '@/components/SectionHeading';
import { Chip } from '@/components/Chip';
import { useLifePulse } from '@/hooks/useLifePulse';
import { palette, priorityColors } from '@/theme/colors';
import { spacing, typography } from '@/theme/layout';
import { formatDate, todayISO } from '@/utils/date';
import type { Goal } from '@/types';

const priorityOptions = ['low', 'medium', 'high'] as const;

export default function GoalsScreen() {
  const { goals, addGoal, toggleGoalCompletion } = useLifePulse();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(todayISO());
  const [priority, setPriority] = useState<typeof priorityOptions[number]>('medium');

  const handleSubmit = async () => {
    if (!title.trim()) {
      Alert.alert('Missing title', 'Please add a goal title.');
      return;
    }
    await addGoal({
      title: title.trim(),
      category: category.trim() || undefined,
      description: description.trim() || undefined,
      dueDate,
      priority,
    });
    setTitle('');
    setCategory('');
    setDescription('');
    setPriority('medium');
    setDueDate(todayISO());
  };

  const { openGoals, completedGoals } = useMemo(() => {
    const open = goals.filter((goal) => !goal.completed);
    const completed = goals.filter((goal) => goal.completed);
    return { openGoals: open, completedGoals: completed };
  }, [goals]);

  return (
    <Screen>
      <SectionHeading title="Add goal" />
      <Card>
        <FormField label="Title" value={title} onChangeText={setTitle} placeholder="Book annual health check" />
        <FormField label="Description" value={description} onChangeText={setDescription} placeholder="Optional" />
        <FormField label="Category" value={category} onChangeText={setCategory} placeholder="Wellness" />
        <FormField
          label="Due date (YYYY-MM-DD)"
          value={dueDate}
          onChangeText={setDueDate}
          placeholder={todayISO()}
          autoCapitalize="none"
        />
        <View style={styles.priorityRow}>
          {priorityOptions.map((option) => (
            <Pressable
              key={option}
              onPress={() => setPriority(option)}
              style={[
                styles.priorityChip,
                priority === option && { backgroundColor: priorityColors[option], opacity: 0.8 },
              ]}
            >
              <Text style={[styles.priorityText, priority === option && { color: '#fff' }]}>
                {option.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </View>
        <Button label="Save goal" onPress={handleSubmit} />
      </Card>

      <SectionHeading title="Active goals" />
      <Card>
        {openGoals.length ? (
          openGoals.map((goal) => <GoalRow key={goal.id} goal={goal} onToggle={toggleGoalCompletion} />)
        ) : (
          <EmptyState title="No goals yet" description="Add a goal and LifePulse will keep you accountable." />
        )}
      </Card>

      <SectionHeading title="Completed" />
      <Card>
        {completedGoals.length ? (
          completedGoals.slice(0, 5).map((goal) => <GoalRow key={goal.id} goal={goal} onToggle={toggleGoalCompletion} />)
        ) : (
          <EmptyState title="Keep building streaks" description="Completed goals will land here." />
        )}
      </Card>
    </Screen>
  );
}

function GoalRow({ goal, onToggle }: { goal: Goal; onToggle: (id: number, completed: boolean) => Promise<void> }) {
  const dueDate = goal.due_date ? formatDate(goal.due_date) : 'No date';
  const completed = goal.completed === 1;
  return (
    <Pressable style={styles.goalRow} onPress={() => onToggle(goal.id, !completed)}>
      <View style={styles.goalContent}>
        <Text style={[styles.goalTitle, completed && styles.completed]}>{goal.title}</Text>
        <Text style={styles.goalMeta}>
          {dueDate} {goal.category ? `• ${goal.category}` : ''}
        </Text>
      </View>
      <Chip label={goal.priority.toUpperCase()} tone="info" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  priorityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  priorityChip: {
    flex: 1,
    marginHorizontal: spacing.xs,
    backgroundColor: palette.mutedSurface,
    borderRadius: 12,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  priorityText: {
    fontWeight: '600',
    color: palette.muted,
  },
  goalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.border,
  },
  goalContent: {
    flex: 1,
    marginRight: spacing.sm,
  },
  goalTitle: {
    fontSize: typography.body,
    fontWeight: '600',
    color: palette.text,
  },
  goalMeta: {
    fontSize: typography.small,
    color: palette.muted,
  },
  completed: {
    textDecorationLine: 'line-through',
    color: palette.muted,
  },
});
