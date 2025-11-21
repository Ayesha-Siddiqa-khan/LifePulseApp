import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EmptyState } from '@/components/EmptyState';
import { FormField } from '@/components/FormField';
import { DateField } from '@/components/DateField';
import { Screen } from '@/components/Screen';
import { SectionHeading } from '@/components/SectionHeading';
import { Chip } from '@/components/Chip';
import { useLifePulse } from '@/hooks/useLifePulse';
import { palette } from '@/theme/colors';
import { spacing, typography } from '@/theme/layout';
import { formatDate, todayISO } from '@/utils/date';
import { formatCurrency } from '@/utils/number';
import type { LandTransaction, ShopTransaction } from '@/types';

type LandType = 'income' | 'expense';
type LedgerType = 'purchase' | 'payment';

const landTypeOptions: LandType[] = ['income', 'expense'];
const ledgerTypeOptions: LedgerType[] = ['purchase', 'payment'];

export default function FinancesScreen() {
  const {
    landTransactions,
    addLandTransaction,
    shopTransactions,
    shopkeepers,
    addShopTransaction,
  } = useLifePulse();

  const [plotName, setPlotName] = useState('');
  const [crop, setCrop] = useState('');
  const [season, setSeason] = useState('');
  const [landType, setLandType] = useState<LandType>('income');
  const [landAmount, setLandAmount] = useState('');
  const [landDate, setLandDate] = useState(todayISO());
  const [notes, setNotes] = useState('');
  const [shopkeeperName, setShopkeeperName] = useState('');
  const [shopName, setShopName] = useState('');
  const [ledgerType, setLedgerType] = useState<LedgerType>('purchase');
  const [ledgerAmount, setLedgerAmount] = useState('');
  const [ledgerDate, setLedgerDate] = useState(todayISO());
  const [description, setDescription] = useState('');

  const landSummary = useMemo(() => summarizeLand(landTransactions), [landTransactions]);
  const ledgerSummary = useMemo(() => summarizeLedger(shopTransactions, shopkeepers), [shopTransactions, shopkeepers]);

  const handleAddLand = async () => {
    if (!plotName.trim() || !landAmount) {
      Alert.alert('Missing info', 'Plot name and amount are required.');
      return;
    }
    await addLandTransaction({
      plotName: plotName.trim(),
      crop: crop.trim() || undefined,
      season: season.trim() || undefined,
      type: landType,
      amount: Number(landAmount),
      date: landDate,
      notes: notes.trim() || undefined,
    });
    setLandAmount('');
    setNotes('');
  };

  const handleAddLedger = async () => {
    if (!shopkeeperName.trim() || !ledgerAmount) {
      Alert.alert('Missing info', 'Shopkeeper name and amount are required.');
      return;
    }
    await addShopTransaction({
      shopkeeperName: shopkeeperName.trim(),
      shopName: shopName.trim() || undefined,
      type: ledgerType,
      amount: Number(ledgerAmount),
      date: ledgerDate,
      description: description.trim() || undefined,
    });
    setLedgerAmount('');
    setDescription('');
  };

  return (
    <Screen>
      <SectionHeading title="Land summary" />
      <Card>
        <View style={styles.statRow}>
          <Stat label="Income" value={formatCurrency(landSummary.income)} />
          <Stat label="Expense" value={formatCurrency(landSummary.expense)} tone="danger" />
          <Stat label="Net" value={formatCurrency(landSummary.net)} tone={landSummary.net >= 0 ? 'success' : 'danger'} />
        </View>
        <View style={styles.divider} />
        {landTransactions.length ? (
          landTransactions.slice(0, 5).map((tx) => (
            <TransactionRow key={tx.id} transaction={tx} />
          ))
        ) : (
          <EmptyState title="No transactions yet" description="Log land income or expenses to view reports." />
        )}
      </Card>

      <SectionHeading title="Add land transaction" />
      <Card>
        <FormField label="Plot name" value={plotName} onChangeText={setPlotName} placeholder="North field" />
        <FormField label="Crop" value={crop} onChangeText={setCrop} placeholder="Wheat" />
        <FormField label="Season" value={season} onChangeText={setSeason} placeholder="Rabi" />
        <FormField label="Amount" value={landAmount} onChangeText={setLandAmount} keyboardType="numeric" />
        <DateField label="Date" value={landDate} onChange={setLandDate} />
        <FormField label="Notes" value={notes} onChangeText={setNotes} placeholder="Optional" />
        <View style={styles.typeRow}>
          {landTypeOptions.map((option) => (
            <Pressable
              key={option}
              onPress={() => setLandType(option)}
              style={[styles.typeChip, landType === option && styles.typeChipActive]}
            >
              <Text style={[styles.typeText, landType === option && styles.typeTextActive]}>{option}</Text>
            </Pressable>
          ))}
        </View>
        <Button label="Save land entry" onPress={handleAddLand} />
      </Card>

      <SectionHeading title="Shopkeeper ledger" />
      <Card>
        {ledgerSummary.length ? (
          ledgerSummary.map((row) => (
            <View key={row.keeper.id} style={styles.ledgerRow}>
              <View>
                <Text style={styles.title}>{row.keeper.name}</Text>
                {row.keeper.shop_name && <Text style={styles.muted}>{row.keeper.shop_name}</Text>}
              </View>
              <Chip label={formatCurrency(row.balance)} tone={row.balance > 0 ? 'warning' : 'success'} />
            </View>
          ))
        ) : (
          <EmptyState title="No dues tracked" description="Track purchases and payments per shopkeeper." />
        )}
      </Card>

      <SectionHeading title="Add ledger entry" />
      <Card>
        <FormField label="Shopkeeper name" value={shopkeeperName} onChangeText={setShopkeeperName} placeholder="Aarti" />
        <FormField label="Shop name" value={shopName} onChangeText={setShopName} placeholder="Local Grocer" />
        <FormField label="Amount" value={ledgerAmount} onChangeText={setLedgerAmount} keyboardType="numeric" />
        <DateField label="Date" value={ledgerDate} onChange={setLedgerDate} />
        <FormField label="Description" value={description} onChangeText={setDescription} placeholder="Milk, veggies…" />
        <View style={styles.typeRow}>
          {ledgerTypeOptions.map((option) => (
            <Pressable
              key={option}
              onPress={() => setLedgerType(option)}
              style={[styles.typeChip, ledgerType === option && styles.typeChipActive]}
            >
              <Text style={[styles.typeText, ledgerType === option && styles.typeTextActive]}>{option}</Text>
            </Pressable>
          ))}
        </View>
        <Button label="Save ledger entry" onPress={handleAddLedger} />
      </Card>
    </Screen>
  );
}

function summarizeLand(transactions: LandTransaction[]) {
  const income = transactions.filter((tx) => tx.type === 'income').reduce((sum, tx) => sum + tx.amount, 0);
  const expense = transactions.filter((tx) => tx.type === 'expense').reduce((sum, tx) => sum + tx.amount, 0);
  return { income, expense, net: income - expense };
}

function summarizeLedger(
  transactions: ShopTransaction[],
  shopkeepers: { id: number; name: string; shop_name?: string | null }[],
) {
  const totals: Record<number, number> = {};
  transactions.forEach((tx) => {
    const amount = tx.type === 'purchase' ? tx.amount : -tx.amount;
    totals[tx.shopkeeper_id] = (totals[tx.shopkeeper_id] ?? 0) + amount;
  });
  return shopkeepers
    .map((keeper) => ({
      keeper,
      balance: totals[keeper.id] ?? 0,
    }))
    .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance))
    .slice(0, 5);
}

function TransactionRow({ transaction }: { transaction: LandTransaction }) {
  return (
    <View style={styles.transactionRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{transaction.type === 'income' ? 'Income' : 'Expense'}</Text>
        <Text style={styles.muted}>{formatDate(transaction.date)}</Text>
        {transaction.crop && <Text style={styles.notes}>{transaction.crop}</Text>}
      </View>
      <Text style={[styles.amount, transaction.type === 'expense' && { color: palette.danger }]}>
        {transaction.type === 'expense' ? '-' : '+'}
        {formatCurrency(transaction.amount)}
      </Text>
    </View>
  );
}

function Stat({
  label,
  value,
  tone = 'default',
}: {
  label: string;
  value: string;
  tone?: 'default' | 'success' | 'danger';
}) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text
        style={[
          styles.statValue,
          tone === 'success' && { color: palette.success },
          tone === 'danger' && { color: palette.danger },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  statRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  stat: {
    flex: 1,
    backgroundColor: palette.mutedSurface,
    borderRadius: 14,
    padding: spacing.md,
  },
  statLabel: {
    fontSize: typography.small,
    color: palette.muted,
  },
  statValue: {
    fontWeight: '700',
    fontSize: typography.subheading,
    color: palette.text,
  },
  divider: {
    height: 1,
    backgroundColor: palette.border,
    marginVertical: spacing.md,
  },
  transactionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.border,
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
  },
  amount: {
    fontSize: typography.body,
    fontWeight: '700',
    color: palette.success,
  },
  typeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  typeChip: {
    flex: 1,
    marginHorizontal: spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: palette.border,
    alignItems: 'center',
  },
  typeChipActive: {
    backgroundColor: palette.primary,
    borderColor: palette.primary,
  },
  typeText: {
    fontWeight: '600',
    color: palette.muted,
  },
  typeTextActive: {
    color: '#fff',
  },
  ledgerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: palette.border,
  },
});
