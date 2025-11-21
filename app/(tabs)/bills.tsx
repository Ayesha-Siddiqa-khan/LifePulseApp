import { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { isBefore, parseISO } from 'date-fns';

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
import type { UtilityBill } from '@/types';

export default function BillsScreen() {
  const { utilityBills, addUtilityBill, toggleBillStatus } = useLifePulse();
  const [type, setType] = useState('Electricity');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(todayISO());
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());

  const handleSubmit = async () => {
    if (!amount) {
      Alert.alert('Missing amount', 'Please provide the bill amount.');
      return;
    }
    await addUtilityBill({
      type: type.trim(),
      amount: Number(amount),
      dueDate,
      month,
      year,
    });
    setAmount('');
  };

  const sections = useMemo(() => categorizeBills(utilityBills), [utilityBills]);

  return (
    <Screen>
      <SectionHeading title="Add bill" />
      <Card>
        <FormField label="Type" value={type} onChangeText={setType} placeholder="Electricity" />
        <FormField label="Amount" value={amount} onChangeText={setAmount} keyboardType="numeric" />
        <DateField label="Due date" value={dueDate} onChange={setDueDate} />
        <View style={styles.inline}>
          <FormField
            label="Month"
            value={String(month)}
            onChangeText={(text) => setMonth(Number(text) || 1)}
            keyboardType="numeric"
            containerStyle={styles.inlineField}
          />
          <FormField
            label="Year"
            value={String(year)}
            onChangeText={(text) => setYear(Number(text) || year)}
            keyboardType="numeric"
            containerStyle={styles.inlineField}
          />
        </View>
        <Button label="Save bill" onPress={handleSubmit} />
      </Card>

      <SectionHeading title="Upcoming" />
      <Card>
        {sections.upcoming.length ? (
          sections.upcoming.map((bill) => (
            <BillRow key={bill.id} bill={bill} onToggle={toggleBillStatus} />
          ))
        ) : (
          <EmptyState title="No upcoming bills" description="LifePulse will remind you here." />
        )}
      </Card>

      <SectionHeading title="Overdue" />
      <Card>
        {sections.overdue.length ? (
          sections.overdue.map((bill) => (
            <BillRow key={`overdue-${bill.id}`} bill={{ ...bill, status: 'overdue' }} onToggle={toggleBillStatus} />
          ))
        ) : (
          <EmptyState title="No overdue bills" description="Great job staying ahead!" />
        )}
      </Card>

      <SectionHeading title="Paid" />
      <Card>
        {sections.paid.length ? (
          sections.paid.map((bill) => <BillRow key={`paid-${bill.id}`} bill={bill} onToggle={toggleBillStatus} />)
        ) : (
          <EmptyState title="Nothing marked paid" description="Tap a bill once you clear it." />
        )}
      </Card>
    </Screen>
  );
}

function categorizeBills(bills: UtilityBill[]) {
  const today = new Date();
  const upcoming: UtilityBill[] = [];
  const overdue: UtilityBill[] = [];
  const paid: UtilityBill[] = [];
  bills.forEach((bill) => {
    if (bill.status === 'paid') {
      paid.push(bill);
      return;
    }
    const due = parseISO(bill.due_date);
    if (isBefore(due, today)) {
      overdue.push({ ...bill, status: 'overdue' });
    } else {
      upcoming.push(bill);
    }
  });
  return {
    upcoming: upcoming.sort((a, b) => a.due_date.localeCompare(b.due_date)),
    overdue: overdue.sort((a, b) => a.due_date.localeCompare(b.due_date)),
    paid: paid.sort((a, b) => b.due_date.localeCompare(a.due_date)),
  };
}

function BillRow({
  bill,
  onToggle,
}: {
  bill: UtilityBill;
  onToggle: (id: number, status: UtilityBill['status']) => Promise<void>;
}) {
  const tone: 'success' | 'danger' | 'warning' =
    bill.status === 'paid' ? 'success' : bill.status === 'overdue' ? 'danger' : 'warning';
  const nextStatus = bill.status === 'paid' ? 'pending' : 'paid';
  return (
    <View style={styles.billRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{bill.type}</Text>
        <Text style={styles.muted}>Due {formatDate(bill.due_date)}</Text>
      </View>
      <View style={styles.meta}>
        <Chip label={bill.status.toUpperCase()} tone={tone} />
        <Text style={styles.amount}>{formatCurrency(bill.amount)}</Text>
        <Button
          label={bill.status === 'paid' ? 'Mark pending' : 'Mark paid'}
          onPress={() => onToggle(bill.id, nextStatus)}
          variant="secondary"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  inline: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  inlineField: {
    flex: 1,
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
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
  amount: {
    fontSize: typography.body,
    fontWeight: '700',
    color: palette.text,
  },
  meta: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
});
