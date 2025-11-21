import { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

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
import type { Subscription } from '@/types';

export default function SubscriptionsScreen() {
  const { subscriptions, addSubscription, toggleSubscriptionStatus } = useLifePulse();
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [cycle, setCycle] = useState('Monthly');
  const [nextRenewalDate, setNextRenewalDate] = useState(todayISO());
  const [paymentMethod, setPaymentMethod] = useState('UPI');

  const handleSubmit = async () => {
    if (!name.trim() || !amount) {
      Alert.alert('Missing info', 'Name and amount are required.');
      return;
    }
    await addSubscription({
      name: name.trim(),
      amount: Number(amount),
      cycle,
      nextRenewalDate,
      paymentMethod: paymentMethod.trim() || undefined,
    });
    setName('');
    setAmount('');
  };

  const totalActive = useMemo(
    () => subscriptions.filter((sub) => sub.status === 'active').reduce((sum, sub) => sum + sub.amount, 0),
    [subscriptions],
  );

  return (
    <Screen>
      <SectionHeading title="Add subscription" />
      <Card>
        <FormField label="Name" value={name} onChangeText={setName} placeholder="Spotify" />
        <FormField label="Amount" value={amount} onChangeText={setAmount} keyboardType="numeric" />
        <FormField label="Billing cycle" value={cycle} onChangeText={setCycle} placeholder="Monthly" />
        <DateField label="Next renewal" value={nextRenewalDate} onChange={setNextRenewalDate} />
        <FormField
          label="Payment method"
          value={paymentMethod}
          onChangeText={setPaymentMethod}
          placeholder="UPI / Card"
        />
        <Button label="Save subscription" onPress={handleSubmit} />
      </Card>

      <SectionHeading title="Active spend" />
      <Card>
        <Text style={styles.total}>{formatCurrency(totalActive)}</Text>
        <Text style={styles.muted}>per cycle</Text>
      </Card>

      <SectionHeading title="All subscriptions" />
      <Card>
        {subscriptions.length ? (
          subscriptions.map((sub) => (
            <SubscriptionRow key={sub.id} subscription={sub} onToggle={toggleSubscriptionStatus} />
          ))
        ) : (
          <EmptyState title="No subscriptions stored" description="Add recurring services to stay in control." />
        )}
      </Card>
    </Screen>
  );
}

function SubscriptionRow({
  subscription,
  onToggle,
}: {
  subscription: Subscription;
  onToggle: (id: number, status: Subscription['status']) => Promise<void>;
}) {
  const tone = subscription.status === 'active' ? 'info' : 'default';
  const nextStatus = subscription.status === 'active' ? 'paused' : 'active';
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{subscription.name}</Text>
        <Text style={styles.muted}>
          {subscription.cycle} • Renew {formatDate(subscription.next_renewal_date)}
        </Text>
      </View>
      <View style={styles.meta}>
        <Chip label={subscription.status.toUpperCase()} tone={tone as any} />
        <Text style={styles.amount}>{formatCurrency(subscription.amount)}</Text>
        <Button
          label={subscription.status === 'active' ? 'Pause' : 'Resume'}
          onPress={() => onToggle(subscription.id, nextStatus)}
          variant="secondary"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  total: {
    fontSize: 32,
    fontWeight: '700',
    color: palette.primary,
  },
  muted: {
    color: palette.muted,
    marginTop: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  meta: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  amount: {
    fontWeight: '700',
    color: palette.text,
  },
});
