import { useMemo } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import { addDays, differenceInCalendarDays, format, isAfter, isBefore, parseISO } from 'date-fns';
import { useRouter } from 'expo-router';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { SectionHeading } from '@/components/SectionHeading';
import { useLifePulse } from '@/hooks/useLifePulse';
import { buildRecommendations } from '@/services/InsightEngine';
import { palette } from '@/theme/colors';
import { spacing, typography } from '@/theme/layout';
import { formatDate } from '@/utils/date';
import { formatCurrency } from '@/utils/number';

export default function DashboardScreen() {
  const router = useRouter();
  const {
    ready,
    notificationsEnabled,
    goals,
    utilityBills,
    subscriptions,
    cycles,
    cycleProfiles,
    landTransactions,
    landContracts,
    shopTransactions,
    shopkeepers,
    landPlots,
    onlineOrders,
    createBackup,
    exportBackup,
    restoreBackup,
    verifyBackups,
    clearData,
  } = useLifePulse();

  const today = new Date();

  const { upcoming, overdue } = useMemo(() => {
    const upcomingGoals = goals
      .filter((goal) => !goal.completed && goal.due_date && isAfter(parseISO(goal.due_date), addDays(today, -1)))
      .sort((a, b) => (a.due_date ?? '').localeCompare(b.due_date ?? ''));
    const overdueGoals = goals
      .filter((goal) => !goal.completed && goal.due_date && isBefore(parseISO(goal.due_date), today))
      .sort((a, b) => (a.due_date ?? '').localeCompare(b.due_date ?? ''));
    return { upcoming: upcomingGoals.slice(0, 3), overdue: overdueGoals.slice(0, 3) };
  }, [goals, today]);

  const upcomingBills = useMemo(() => {
    const billList = utilityBills
      .filter((bill) => bill.status !== 'paid' && isAfter(parseISO(bill.due_date), addDays(today, -2)))
      .sort((a, b) => a.due_date.localeCompare(b.due_date));
    return billList.slice(0, 3);
  }, [utilityBills, today]);

  const renewals = useMemo(() => {
    const data = subscriptions
      .filter((sub) => sub.status === 'active')
      .sort((a, b) => a.next_renewal_date.localeCompare(b.next_renewal_date));
    return data.slice(0, 3);
  }, [subscriptions]);

  const cycleOverview = useMemo(() => {
    if (!cycles.length) {
      return { status: 'empty' as const };
    }
    const cyclesByProfile: Record<number, typeof cycles> = {};
    cycles.forEach((cycle) => {
      const key = cycle.profile_id ?? 1;
      cyclesByProfile[key] = cyclesByProfile[key] ? [...cyclesByProfile[key], cycle] : [cycle];
    });
    const [primaryProfileId, primaryCycles] =
      Object.entries(cyclesByProfile).sort((a, b) => b[1].length - a[1].length)[0] ?? [];
    if (!primaryProfileId || !primaryCycles) {
      return { status: 'empty' as const };
    }
    const profileName = cycleProfiles.find((p) => p.id === Number(primaryProfileId))?.name ?? 'Cycle';
    const ordered = [...primaryCycles].sort((a, b) => b.start_date.localeCompare(a.start_date));
    if (ordered.length < 2) {
      return {
        status: 'needs-more' as const,
        lastDate: ordered[0]?.start_date,
        profileName,
      };
    }
    const diffs: number[] = [];
    for (let i = 0; i < ordered.length - 1; i += 1) {
      const current = parseISO(ordered[i].start_date);
      const next = parseISO(ordered[i + 1].start_date);
      diffs.push(differenceInCalendarDays(current, next));
    }
    const averageLength = Math.max(24, Math.round(diffs.reduce((sum, diff) => sum + diff, 0) / diffs.length));
    const prediction = format(addDays(parseISO(ordered[0].start_date), averageLength), 'dd-MM');
    return {
      status: 'ready' as const,
      profileName,
      prediction,
      averageLength,
      sampleSize: ordered.length,
    };
  }, [cycles, cycleProfiles]);

  const landSummary = useMemo(() => {
    const income = landTransactions.filter((tx) => tx.type === 'income').reduce((sum, tx) => sum + tx.amount, 0);
    const expense = landTransactions.filter((tx) => tx.type === 'expense').reduce((sum, tx) => sum + tx.amount, 0);
    return { income, expense, net: income - expense };
  }, [landTransactions]);

  const ledgerSummary = useMemo(() => {
    const balances: Record<number, number> = {};
    shopTransactions.forEach((tx) => {
      const amount = tx.type === 'purchase' ? tx.amount : -tx.amount;
      balances[tx.shopkeeper_id] = (balances[tx.shopkeeper_id] ?? 0) + amount;
    });

    return shopkeepers
      .map((keeper) => ({
        keeper,
        balance: balances[keeper.id] ?? 0,
      }))
      .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance))
      .slice(0, 3);
  }, [shopTransactions, shopkeepers]);

  const insightState = useMemo(
    () => ({
      goals,
      cycles,
      cycleProfiles,
      landPlots,
      landTransactions,
      landContracts,
      shopkeepers,
      shopTransactions,
      utilityBills,
      onlineOrders,
      subscriptions,
    }),
    [
      goals,
      cycles,
      cycleProfiles,
      landPlots,
      landTransactions,
      landContracts,
      shopkeepers,
      shopTransactions,
      utilityBills,
      onlineOrders,
      subscriptions,
    ],
  );

  const recommendations = useMemo(() => buildRecommendations(insightState), [insightState]);

  const handleBackup = async () => {
    const result = await exportBackup();
    const details = [
      result.shared ? 'Shared backup file.' : 'Backup file saved locally.',
      result.path ? `JSON snapshot: ${result.path}` : null,
      result.dbBackupPath ? `DB copy: ${result.dbBackupPath}` : null,
      result.error ? `Note: ${result.error}` : null,
    ]
      .filter(Boolean)
      .join('\n');
    Alert.alert(
      result.ok ? 'Backup created' : 'Backup failed',
      result.ok ? details : `Unable to create a backup.\n${result.error ? result.error : 'Try again later.'}`,
    );
  };

  const handleExportBackup = async () => {
    const result = await exportBackup();
    const details = [
      result.shared ? 'Shared backup file.' : 'Backup file saved locally.',
      result.path ? `JSON snapshot: ${result.path}` : null,
      result.dbBackupPath ? `DB copy: ${result.dbBackupPath}` : null,
      result.error ? `Note: ${result.error}` : null,
    ]
      .filter(Boolean)
      .join('\n');
    Alert.alert(
      result.ok ? 'Backup exported' : 'Export failed',
      result.ok ? details : `Unable to export backup.\n${result.error ?? 'Try again later.'}`,
    );
  };

  const handleRestore = async () => {
    const restored = await restoreBackup();
    const message = restored.ok
      ? 'Latest backup applied.'
      : `${restored.error ?? 'No backup found.'}${restored.details ? `\nDetails: ${restored.details}` : ''}`;
    Alert.alert(restored.ok ? 'Backup restored' : 'Restore blocked', message);
  };

  const formatBytes = (bytes: number) => {
    if (!bytes) return '0 B';
    const kb = bytes / 1024;
    if (kb < 1024) return `${kb.toFixed(1)} KB`;
    const mb = kb / 1024;
    return `${mb.toFixed(2)} MB`;
  };

  const handleVerifyBackups = async () => {
    const results = await verifyBackups();
    if (!results.length) {
      Alert.alert('No backups found', 'No .db backups were detected in app storage.');
      return;
    }
    const unique = results.filter(
      (item, index, arr) => arr.findIndex((entry) => entry.uri === item.uri) === index,
    );
    const latestModified = unique[0]?.modified ?? null;
    const formatModified = (value?: number | null) => {
      if (!value) return 'unknown time';
      const dt = new Date(value);
      // Handle seconds timestamps by normalizing to ms when needed
      const normalized = value < 10_000_000_000 ? new Date(value * 1000) : dt;
      return normalized.toLocaleString();
    };

    const summary = unique
      .map((item, index) => {
        const status = item.valid ? '[OK]' : '[Needs attention]';
        const reason = item.valid ? 'SQLite header detected' : item.reason ?? 'Unreadable';
        const isLatest = index === 0;
        const timestamp = formatModified(item.modified);
        return `${status} ${item.name}${isLatest ? ' (latest)' : ''} (${formatBytes(item.size)}) @ ${timestamp}: ${reason}`;
      })
      .join('\n');
    Alert.alert('Backup verification', summary);
  };

  const confirmAndClearData = () => {
    Alert.alert(
      'Clear all data?',
      'This deletes all LifePulse data on this device. A backup will be created first. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear data',
          style: 'destructive',
          onPress: async () => {
            const result = await clearData();
            const body = result.ok
              ? `All data has been deleted.${result.backupPath ? `\nBackup saved at: ${result.backupPath}` : ''}${
                  result.warning ? `\nNote: ${result.warning}` : ''
                }`
              : `Nothing was deleted.\n${result.error ?? 'Unable to clear data.'}${
                  result.details ? `\nDetails: ${result.details}` : ''
                }`;
            Alert.alert(result.ok ? 'Data cleared' : 'Clear blocked', body);
          },
        },
      ],
    );
  };

  if (!ready) {
    return (
      <Screen contentContainerStyle={styles.centered}>
        <ActivityIndicator color={palette.primary} size="large" />
        <Text style={styles.loadingText}>Setting things up...</Text>
      </Screen>
    );
  }

  return (
    <Screen>
      <SectionHeading title="Today at a glance" />
      <Card>
        <View style={styles.statRow}>
          <Stat label="Active goals" value={goals.filter((goal) => !goal.completed).length.toString()} />
          <Stat label="Open bills" value={upcomingBills.length.toString()} tone="warning" />
          <Stat label="Subscriptions" value={subscriptions.filter((sub) => sub.status === 'active').length.toString()} />
        </View>
      </Card>

      <SectionHeading title="Tasks" />
      <Card>
        {overdue.length === 0 && upcoming.length === 0 ? (
          <EmptyState title="You're all caught up!" description="Add a goal and LifePulse will keep it top of mind." />
        ) : (
          <>
            {overdue.map((goal) => (
              <View key={`overdue-${goal.id}`} style={styles.row}>
                <View style={styles.textGroup}>
                  <Text style={styles.title}>{goal.title}</Text>
                  <Text style={styles.muted}>Due {formatDate(goal.due_date, 'No date')}</Text>
                </View>
                <Chip label="Overdue" tone="danger" />
              </View>
            ))}
            {upcoming.map((goal) => (
              <View key={`upcoming-${goal.id}`} style={styles.row}>
                <View style={styles.textGroup}>
                  <Text style={styles.title}>{goal.title}</Text>
                  <Text style={styles.muted}>Due {formatDate(goal.due_date, 'No date')}</Text>
                </View>
                <Chip label="Upcoming" tone="info" />
              </View>
            ))}
          </>
        )}
      </Card>

      <SectionHeading title="Bills & renewals" />
      <Card>
        {upcomingBills.length === 0 && renewals.length === 0 ? (
          <EmptyState title="No upcoming reminders" description="LifePulse watches your bills and subscriptions." />
        ) : (
          <>
            {upcomingBills.map((bill) => (
              <View key={`bill-${bill.id}`} style={styles.row}>
                <View style={styles.textGroup}>
                  <Text style={styles.title}>{bill.type}</Text>
                  <Text style={styles.muted}>Due {formatDate(bill.due_date)}</Text>
                </View>
                <Text style={styles.amount}>{formatCurrency(bill.amount)}</Text>
              </View>
            ))}
            {renewals.map((sub) => (
              <View key={`sub-${sub.id}`} style={styles.row}>
                <View style={styles.textGroup}>
                  <Text style={styles.title}>{sub.name}</Text>
                  <Text style={styles.muted}>Renews {formatDate(sub.next_renewal_date)}</Text>
                </View>
                <Chip label={sub.cycle} tone="info" />
              </View>
            ))}
          </>
        )}
      </Card>

      <SectionHeading title="Finance signals" />
      <Card>
        <View style={styles.statRow}>
          <Stat label="Land income" value={formatCurrency(landSummary.income)} />
          <Stat label="Land expense" value={formatCurrency(landSummary.expense)} tone="danger" />
          <Stat
            label="Net"
            value={formatCurrency(landSummary.net)}
            tone={landSummary.net >= 0 ? 'success' : 'danger'}
          />
        </View>
        <View style={styles.divider} />
        {ledgerSummary.length ? (
          ledgerSummary.map(({ keeper, balance }) => (
            <View key={keeper.id} style={styles.row}>
              <View style={styles.textGroup}>
                <Text style={styles.title}>{keeper.name}</Text>
                {keeper.shop_name && <Text style={styles.muted}>{keeper.shop_name}</Text>}
              </View>
              <Chip label={formatCurrency(balance)} tone={balance > 0 ? 'warning' : 'success'} />
            </View>
          ))
        ) : (
          <EmptyState title="No ledger entries yet" description="Track grocery dues and payouts with a few taps." />
        )}
      </Card>

      <SectionHeading title="Assistant suggestions" />
      <Card>
        {recommendations.length ? (
          recommendations.map((tip) => (
            <View key={tip} style={styles.tipRow}>
              <View style={styles.bullet} />
              <Text style={styles.tipText}>{tip}</Text>
            </View>
          ))
        ) : (
          <EmptyState
            title="Everything looks steady"
            description="LifePulse will nudge you when something needs attention."
          />
        )}
      </Card>

      <SectionHeading title="Data safety & reminders" />
      <Card>
        <View style={styles.buttonRow}>
          <Button label="Backup data" onPress={handleBackup} />
          <Button label="Restore backup" variant="secondary" onPress={handleRestore} />
          <Button label="Export & share" variant="secondary" onPress={handleExportBackup} />
          <Button label="Verify backups" variant="secondary" onPress={handleVerifyBackups} />
          <Button label="Clear data" variant="ghost" onPress={confirmAndClearData} />
        </View>
        <Text style={styles.metaInfo}>
          Notifications: {notificationsEnabled ? 'enabled' : 'disabled - allow notifications in system settings.'}
        </Text>
      </Card>
    </Screen>
  );
}

function Stat({
  label,
  value,
  tone = 'default',
}: {
  label: string;
  value: string;
  tone?: 'default' | 'success' | 'warning' | 'danger';
}) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text
        style={[
          styles.statValue,
          tone === 'success' && { color: palette.success },
          tone === 'warning' && { color: palette.warning },
          tone === 'danger' && { color: palette.danger },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
  },
  loadingText: {
    fontSize: typography.body,
    color: palette.muted,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  stat: {
    flex: 1,
    backgroundColor: palette.mutedSurface,
    borderRadius: 16,
    padding: spacing.md,
  },
  statLabel: {
    fontSize: typography.small,
    color: palette.muted,
    marginBottom: spacing.xs,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    color: palette.text,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    gap: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.border,
  },
  textGroup: {
    flex: 1,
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
  amount: {
    fontSize: typography.body,
    fontWeight: '700',
    color: palette.text,
  },
  highlight: {
    fontSize: 28,
    fontWeight: '700',
    color: palette.primary,
    marginVertical: spacing.sm,
  },
  inlineCta: {
    marginTop: spacing.md,
  },
  divider: {
    height: 1,
    backgroundColor: palette.border,
    marginVertical: spacing.md,
  },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  bullet: {
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: palette.primary,
    marginTop: spacing.xs,
  },
  tipText: {
    flex: 1,
    fontSize: typography.body,
    color: palette.text,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  metaInfo: {
    marginTop: spacing.sm,
    fontSize: typography.small,
    color: palette.muted,
  },
});
