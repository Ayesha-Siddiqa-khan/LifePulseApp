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
import type { OnlineOrder } from '@/types';

type OrderStatus = 'ordered' | 'shipped' | 'delivered';
const statusOptions: OrderStatus[] = ['ordered', 'shipped', 'delivered'];

export default function ShoppingScreen() {
  const { onlineOrders, addOnlineOrder } = useLifePulse();
  const [store, setStore] = useState('');
  const [items, setItems] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [status, setStatus] = useState<OrderStatus>('ordered');
  const [orderDate, setOrderDate] = useState(todayISO());

  const handleSubmit = async () => {
    if (!store.trim() || !amount) {
      Alert.alert('Missing info', 'Store name and amount are required.');
      return;
    }
    await addOnlineOrder({
      store: store.trim(),
      items: items.trim() || undefined,
      amount: Number(amount),
      paymentMethod: paymentMethod.trim() || undefined,
      orderDate,
      status,
    });
    setStore('');
    setItems('');
    setAmount('');
    setStatus('ordered');
  };

  const grouped = useMemo(() => groupOrders(onlineOrders), [onlineOrders]);

  return (
    <Screen>
      <SectionHeading title="Add order" />
      <Card>
        <FormField label="Store" value={store} onChangeText={setStore} placeholder="Amazon" />
        <FormField label="Items" value={items} onChangeText={setItems} placeholder="Sneakers" />
        <FormField label="Amount" value={amount} onChangeText={setAmount} keyboardType="numeric" />
        <FormField label="Payment method" value={paymentMethod} onChangeText={setPaymentMethod} placeholder="UPI" />
        <DateField label="Order date" value={orderDate} onChange={setOrderDate} />
        <View style={styles.statusRow}>
          {statusOptions.map((option) => (
            <Pressable
              key={option}
              onPress={() => setStatus(option)}
              style={[styles.statusChip, status === option && styles.statusChipActive]}
            >
              <Text style={[styles.statusText, status === option && styles.statusTextActive]}>{option}</Text>
            </Pressable>
          ))}
        </View>
        <Button label="Save order" onPress={handleSubmit} />
      </Card>

      <SectionHeading title="Orders" />
      <Card>
        {onlineOrders.length ? (
          grouped.map((group) => (
            <View key={group.status} style={styles.group}>
              <Text style={styles.groupTitle}>{group.status.toUpperCase()}</Text>
              {group.orders.map((order) => (
                <OrderRow key={order.id} order={order} />
              ))}
            </View>
          ))
        ) : (
          <EmptyState title="No orders tracked" description="Capture delivery status and spending trends." />
        )}
      </Card>
    </Screen>
  );
}

function groupOrders(orders: OnlineOrder[]) {
  const statuses: OrderStatus[] = ['ordered', 'shipped', 'delivered'];
  return statuses.map((status) => ({
    status,
    orders: orders.filter((order) => order.status === status),
  }));
}

function OrderRow({ order }: { order: OnlineOrder }) {
  const tone: 'info' | 'warning' | 'success' =
    order.status === 'ordered' ? 'info' : order.status === 'shipped' ? 'warning' : 'success';
  return (
    <View style={styles.orderRow}>
      <View>
        <Text style={styles.title}>{order.store}</Text>
        <Text style={styles.muted}>{order.items || 'No items noted'}</Text>
        <Text style={styles.muted}>Ordered {formatDate(order.order_date)}</Text>
      </View>
      <View style={styles.meta}>
        <Chip label={order.status.toUpperCase()} tone={tone} />
        <Text style={styles.amount}>{formatCurrency(order.amount)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  statusChip: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: 10,
    backgroundColor: palette.mutedSurface,
    marginHorizontal: spacing.xs,
    alignItems: 'center',
  },
  statusChipActive: {
    backgroundColor: palette.primary,
  },
  statusText: {
    fontWeight: '600',
    color: palette.muted,
  },
  statusTextActive: {
    color: '#fff',
  },
  group: {
    marginBottom: spacing.md,
  },
  groupTitle: {
    fontSize: typography.small,
    fontWeight: '700',
    color: palette.muted,
    marginBottom: spacing.xs,
  },
  orderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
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
  meta: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  amount: {
    fontSize: typography.body,
    fontWeight: '700',
    color: palette.text,
  },
});
