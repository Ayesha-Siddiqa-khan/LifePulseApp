import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { FormField } from '@/components/FormField';
import { DateField } from '@/components/DateField';
import { Screen } from '@/components/Screen';
import { SectionHeading } from '@/components/SectionHeading';
import { useLifePulse } from '@/hooks/useLifePulse';
import { palette } from '@/theme/colors';
import { spacing, typography } from '@/theme/layout';
import { formatDate, todayISO } from '@/utils/date';

const profileColors = ['#f56a79', '#f6a41c', '#43b5f5'];
type CycleInsights = ReturnType<typeof getCycleInsights>;

export default function HealthScreen() {
  const {
    cycles,
    addCycle,
    cycleProfiles,
    addCycleProfile,
    updateCycleProfile,
    deleteCycleProfile,
  } = useLifePulse();
  const [startDate, setStartDate] = useState(todayISO());
  const [endDate, setEndDate] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedProfileId, setSelectedProfileId] = useState<number | null>(null);
  const [profileName, setProfileName] = useState('');
  const [profileSummary, setProfileSummary] = useState('');
  const [isAddingProfile, setIsAddingProfile] = useState(false);

  useEffect(() => {
    if (!selectedProfileId && cycleProfiles.length && !isAddingProfile) {
      setSelectedProfileId(cycleProfiles[0].id);
    }
  }, [cycleProfiles, selectedProfileId, isAddingProfile]);

  useEffect(() => {
    const active = cycleProfiles.find((p) => p.id === selectedProfileId);
    if (active) {
      setProfileName(active.name);
      setProfileSummary(active.summary ?? '');
      setIsAddingProfile(false);
    } else {
      setProfileName('');
      setProfileSummary('');
    }
  }, [cycleProfiles, selectedProfileId]);

  const profileCards = useMemo(() => {
    return cycleProfiles.map((profile, index) => {
      const profileCycles = cycles.filter((cycle) => (cycle.profile_id ?? 1) === profile.id);
      const insights = getCycleInsights(profileCycles);
      const lastCycle = profileCycles.sort((a, b) => b.start_date.localeCompare(a.start_date))[0];
      return {
        profile,
        insights,
        lastCycle,
        color: profileColors[index % profileColors.length],
      };
    });
  }, [cycleProfiles, cycles]);

  const activeProfile = profileCards.find((card) => card.profile.id === selectedProfileId);
  const defaultInsights: CycleInsights = { averageLength: undefined, prediction: undefined, regularity: 'Collecting data' };
  const insights = activeProfile?.insights ?? defaultInsights;

  const handleSubmit = async () => {
    if (!startDate || !selectedProfileId) {
      Alert.alert('Missing date', 'Please provide a start date.');
      return;
    }
    await addCycle({
      startDate,
      endDate: endDate || undefined,
      notes: notes.trim() || undefined,
      profileId: selectedProfileId,
    });
    setStartDate(todayISO());
    setEndDate('');
    setNotes('');
  };

  const handleSaveProfile = async () => {
    if (!profileName.trim()) {
      Alert.alert('Missing name', 'Give this person a name.');
      return;
    }
    if (selectedProfileId) {
      await updateCycleProfile(selectedProfileId, { name: profileName.trim(), summary: profileSummary.trim() || undefined });
      setIsAddingProfile(false);
    } else {
      const newId = await addCycleProfile({ name: profileName.trim(), summary: profileSummary.trim() || undefined });
      if (newId) {
        setSelectedProfileId(newId);
        setIsAddingProfile(false);
      }
    }
  };

  const handleDeleteProfile = async () => {
    if (!selectedProfileId) return;
    if (cycleProfiles.length <= 1) {
      Alert.alert('Keep at least one profile', 'You need one profile to log cycles.');
      return;
    }
    const toDelete = cycleProfiles.find((p) => p.id === selectedProfileId);
    Alert.alert(
      'Delete profile?',
      `Remove ${toDelete?.name ?? 'this profile'} and keep their cycles unattached?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteCycleProfile(selectedProfileId);
            const nextProfile = cycleProfiles.find((p) => p.id !== selectedProfileId);
            setSelectedProfileId(nextProfile?.id ?? null);
          },
        },
      ],
    );
  };

  const sortedCycles = [...cycles]
    .filter((cycle) => (cycle.profile_id ?? 1) === selectedProfileId)
    .sort((a, b) => b.start_date.localeCompare(a.start_date));

  return (
    <Screen>
      <SectionHeading title="Cycle circle" />
      <Card>
        <View style={styles.cardRow}>
          {profileCards.map((card) => (
            <ProfileBadge
              key={card.profile.id}
              name={card.profile.name}
              summary={card.profile.summary}
              color={card.color}
              insights={card.insights}
              selected={selectedProfileId === card.profile.id}
              onPress={() => {
                setIsAddingProfile(false);
                setSelectedProfileId(card.profile.id);
              }}
            />
          ))}
        </View>
      </Card>

      <SectionHeading title="Log cycle" />
      <Card>
        <DateField label="Start date" value={startDate} onChange={setStartDate} />
        <DateField label="End date" value={endDate} onChange={setEndDate} placeholder="Optional" />
        <FormField label="Notes" value={notes} onChangeText={setNotes} placeholder="Cramps, cravings, etc." />
        <Button label={`Save cycle for ${activeProfile?.profile.name ?? 'profile'}`} onPress={handleSubmit} />
      </Card>

      <SectionHeading title="Manage profiles" />
      <Card>
        <FormField
          label="Name"
          value={profileName}
          onChangeText={setProfileName}
          placeholder="e.g. Hina"
        />
        <FormField
          label="Summary"
          value={profileSummary}
          onChangeText={setProfileSummary}
          placeholder="Describe mood or rhythm"
        />
        <View style={styles.buttonRow}>
          <Button label={selectedProfileId ? 'Save changes' : 'Add profile'} onPress={handleSaveProfile} />
          <Button label="Delete" variant="secondary" onPress={handleDeleteProfile} />
        </View>
        <Button
          style={{ marginTop: spacing.sm }}
          label="Start a new profile"
          variant="secondary"
          onPress={() => {
            setSelectedProfileId(null);
            setProfileName('');
            setProfileSummary('');
            setIsAddingProfile(true);
          }}
        />
      </Card>

      <SectionHeading title="Insights" />
      <Card>
        {insights.averageLength ? (
          <>
            <View style={styles.insightRow}>
              <Text style={styles.insightLabel}>Average length</Text>
              <Text style={styles.insightValue}>{insights.averageLength} days</Text>
            </View>
            <View style={styles.insightRow}>
              <Text style={styles.insightLabel}>Regularity</Text>
              <Text style={styles.insightValue}>{insights.regularity}</Text>
            </View>
            {insights.prediction && (
              <View style={styles.insightRow}>
                <Text style={styles.insightLabel}>Next cycle prediction</Text>
                <Text style={[styles.insightValue, styles.highlight]}>{insights.prediction}</Text>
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
                <Text style={styles.title}>Started {formatDate(cycle.start_date)}</Text>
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
  const prediction = format(addDays(parseISO(ordered[0].start_date), averageLength), 'dd-MM');
  return { averageLength, prediction, regularity };
}

const styles = StyleSheet.create({
  cardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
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
  badge: {
    flexBasis: '30%',
    minWidth: 120,
    flexGrow: 1,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 16,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  badgeName: {
    fontSize: typography.body,
    fontWeight: '700',
  },
  badgeSummary: {
    fontSize: typography.small,
    color: palette.muted,
    marginTop: spacing.xs,
  },
  badgePrediction: {
    marginTop: spacing.sm,
    fontWeight: '600',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
});

interface ProfileBadgeProps {
  name: string;
  summary?: string | null;
  color: string;
  insights: CycleInsights;
  selected: boolean;
  onPress: () => void;
}

function ProfileBadge({ name, summary, color, insights, selected, onPress }: ProfileBadgeProps) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.badge,
        {
          borderColor: selected ? color : palette.border,
          backgroundColor: selected ? `${color}15` : '#fff',
        },
      ]}
    >
      <Text style={[styles.badgeName, { color }]}>{name}</Text>
      <Text style={styles.badgeSummary}>{summary ?? 'Tracking wellbeing'} </Text>
      <Text style={[styles.badgePrediction, { color: selected ? color : palette.muted }]}>
        {insights.prediction ? `Next: ${insights.prediction}` : 'Log 2 cycles'}
      </Text>
    </Pressable>
  );
}
