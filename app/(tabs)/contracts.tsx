import { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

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
import { formatDate } from '@/utils/date';
import { formatCurrency } from '@/utils/number';
import type { LandContract, LandContractPayment } from '@/types';

export default function ContractsScreen() {
  const { landContracts, landContractPayments, addLandContract, recordContractPayment } = useLifePulse();
  const [tenantName, setTenantName] = useState('');
  const [plotName, setPlotName] = useState('');
  const [acres, setAcres] = useState('');
  const [contractValue, setContractValue] = useState('');
  const [advancePaid, setAdvancePaid] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [notes, setNotes] = useState('');

  const [selectedContractId, setSelectedContractId] = useState<number | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentNote, setPaymentNote] = useState('');

  const summary = useMemo(() => {
    const active = landContracts.filter((contract) => contract.status === 'active');
    const totalValue = active.reduce((sum, contract) => sum + contract.contract_value, 0);
    const received = active.reduce((sum, contract) => sum + contract.advance_paid, 0);
    return {
      activeCount: active.length,
      totalValue,
      outstanding: totalValue - received,
    };
  }, [landContracts]);

  const totalAmount = useMemo(() => {
    const acreage = Number(acres);
    const perAcre = Number(contractValue);
    if (!acreage || !perAcre) return 0;
    return acreage * perAcre;
  }, [acres, contractValue]);

  const handleAddContract = async () => {
    if (!tenantName.trim() || !plotName.trim() || !acres || !contractValue) {
      Alert.alert('Missing info', 'Tenant name, field name, acres, and contract value are required.');
      return;
    }
    if (Number(acres) <= 0 || Number(contractValue) <= 0) {
      Alert.alert('Invalid numbers', 'Please enter positive numbers for acres and contract value.');
      return;
    }
    const finalValue = totalAmount || Number(contractValue);
    await addLandContract({
      tenantName: tenantName.trim(),
      plotName: plotName.trim(),
      contractValue: finalValue,
      advancePaid: advancePaid ? Number(advancePaid) : 0,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      notes: notes.trim() || undefined,
    });
    setTenantName('');
    setPlotName('');
    setAcres('');
    setContractValue('');
    setAdvancePaid('');
    setStartDate('');
    setEndDate('');
    setNotes('');
  };

  const handleRecordPayment = async () => {
    if (!selectedContractId || !paymentAmount) {
      Alert.alert('Missing info', 'Select a contract and enter payment amount.');
      return;
    }
    await recordContractPayment(selectedContractId, Number(paymentAmount), paymentNote.trim() || undefined);
    setPaymentAmount('');
    setPaymentNote('');
  };

  return (
    <Screen>
      <SectionHeading title="Contract summary" />
      <Card>
        <View style={styles.statRow}>
          <Stat label="Total value" value={formatCurrency(summary.totalValue)} />
          <Stat label="Outstanding" value={formatCurrency(summary.outstanding)} tone="danger" />
        </View>
      </Card>

      <SectionHeading title="Add contract" />
      <Card>
        <FormField
          label="Tenant name"
          value={tenantName}
          onChangeText={setTenantName}
          placeholder="Ali Khan"
          autoFocus
        />
        <FormField label="Field name" value={plotName} onChangeText={setPlotName} placeholder="South field" />
        <FormField
          label="Acres"
          value={acres}
          onChangeText={setAcres}
          keyboardType="numeric"
          placeholder="e.g. 5"
        />
        <FormField
          label="Contract value"
          value={contractValue}
          onChangeText={setContractValue}
          keyboardType="numeric"
          placeholder="200000"
        />
        <FormField
          label="Total amount (acres x value)"
          value={totalAmount ? formatCurrency(totalAmount) : ''}
          editable={false}
          placeholder="Auto-calculated"
        />
        <FormField
          label="Advance received"
          value={advancePaid}
          onChangeText={setAdvancePaid}
          keyboardType="numeric"
          placeholder="50000"
        />
        <DateField label="Start date" value={startDate} onChange={setStartDate} />
        <DateField label="End date" value={endDate} onChange={setEndDate} />
        <FormField label="Notes" value={notes} onChangeText={setNotes} placeholder="Terms, crop share, etc." />
        <Button label="Save contract" onPress={handleAddContract} />
      </Card>

      <SectionHeading title="Active contracts" />
      <Card>
        {landContracts.length ? (
          landContracts.map((contract) => (
            <ContractRow
              key={contract.id}
              contract={contract}
              payments={landContractPayments.filter((p) => p.contract_id === contract.id)}
            />
          ))
        ) : (
          <EmptyState title="No contracts yet" description="Track lease agreements and payouts here." />
        )}
      </Card>

      <SectionHeading title="Record payment" />
      <Card>
        <FormField
          label="Contract ID"
          value={selectedContractId ? String(selectedContractId) : ''}
          onChangeText={(text) => setSelectedContractId(Number(text) || null)}
          keyboardType="numeric"
          placeholder="Choose from list above"
        />
        <FormField
          label="Amount received"
          value={paymentAmount}
          onChangeText={setPaymentAmount}
          keyboardType="numeric"
        />
        <FormField
          label="Note (partial payment)"
          value={paymentNote}
          onChangeText={setPaymentNote}
          placeholder="e.g., crop share, partial rent"
        />
        <Button label="Add payment" onPress={handleRecordPayment} />
      </Card>
      <View style={{ height: spacing.xl * 2 }} />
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
  tone?: 'default' | 'danger';
}) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text
        style={[
          styles.statValue,
          tone === 'danger' && { color: palette.danger },
        ]}
        numberOfLines={1}
        ellipsizeMode="tail"
      >
        {value}
      </Text>
    </View>
  );
}

function ContractRow({ contract, payments }: { contract: LandContract; payments: LandContractPayment[] }) {
  const outstanding = contract.contract_value - contract.advance_paid;
  const recentPayments = payments.slice(0, 3);
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <View style={styles.rowHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{contract.tenant_name}</Text>
            <Text style={styles.subtitle}>{contract.plot_name}</Text>
          </View>
          <Text style={styles.metaValue}>{formatCurrency(contract.contract_value)}</Text>
        </View>

        <View style={styles.metaLine}>
          <Text style={styles.metaText}>Start {formatDate(contract.start_date ?? '')}</Text>
          <Text style={styles.metaDivider}>|</Text>
          <Text style={styles.metaText}>End {formatDate(contract.end_date ?? '')}</Text>
        </View>

        <View style={styles.metaChips}>
          <Text style={styles.chip}>Received {formatCurrency(contract.advance_paid)}</Text>
          <Text style={[styles.chip, outstanding > 0 && styles.chipWarning]}>
            Due {formatCurrency(outstanding)}
          </Text>
          <Text style={styles.chipMuted}>ID #{contract.id}</Text>
        </View>

        {contract.notes && <Text style={styles.notes}>{contract.notes}</Text>}

        <View style={styles.paymentBlock}>
          <Text style={styles.paymentLabel}>Payments</Text>
          {recentPayments.length > 0 ? (
            <View style={styles.paymentList}>
              {recentPayments.map((pay) => (
                <View key={pay.id} style={styles.paymentRow}>
                  <Text style={styles.paymentDate}>{formatDate(pay.date ?? '')}</Text>
                  <Text style={styles.paymentAmount}>{formatCurrency(pay.amount)}</Text>
                  {pay.note ? <Text style={styles.paymentNote}>{pay.note}</Text> : null}
                </View>
              ))}
              {payments.length > recentPayments.length && (
                <Text style={styles.paymentMore}>+ {payments.length - recentPayments.length} more payments</Text>
              )}
            </View>
          ) : (
            <Text style={styles.paymentNote}>No payments yet</Text>
          )}
        </View>
      </View>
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
    borderRadius: 16,
    padding: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  statLabel: {
    fontSize: typography.small,
    color: palette.muted,
    textAlign: 'center',
  },
  statValue: {
    fontSize: typography.small,
    fontWeight: '700',
    color: palette.text,
    marginTop: spacing.xs / 2,
    lineHeight: typography.small + 2,
    flexWrap: 'nowrap',
    flexShrink: 1,
    textAlign: 'center',
  },
  row: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    backgroundColor: '#fff',
    borderRadius: 16,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 2,
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  rowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  subtitle: {
    fontSize: typography.small,
    color: palette.muted,
    marginTop: 2,
  },
  metaLine: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  metaText: {
    fontSize: typography.small,
    color: palette.muted,
  },
  metaDivider: {
    fontSize: typography.small,
    color: palette.muted,
  },
  metaChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  chip: {
    backgroundColor: '#e5f2ff',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs / 2,
    borderRadius: 999,
    fontSize: typography.small,
    color: '#0b5fa5',
    fontWeight: '600',
  },
  chipWarning: {
    backgroundColor: '#fff3d6',
    color: '#c26a00',
  },
  chipMuted: {
    backgroundColor: '#eef0f4',
    color: '#6b7280',
  },
  title: {
    fontSize: typography.body,
    fontWeight: '600',
    color: palette.text,
  },
  notes: {
    marginTop: spacing.xs,
    fontSize: typography.small,
    color: palette.text,
  },
  paymentBlock: {
    marginTop: spacing.sm,
    gap: spacing.xs,
  },
  paymentLabel: {
    fontSize: typography.small,
    fontWeight: '700',
    color: palette.text,
  },
  paymentList: {
    marginTop: spacing.xs,
    gap: 4,
  },
  paymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  paymentDate: {
    fontSize: typography.small,
    color: palette.muted,
    minWidth: 82,
  },
  paymentAmount: {
    fontSize: typography.small,
    fontWeight: '700',
    color: palette.text,
  },
  paymentNote: {
    fontSize: typography.small,
    color: palette.muted,
    flexShrink: 1,
    maxWidth: '50%',
  },
  paymentMore: {
    fontSize: typography.small,
    color: palette.muted,
    fontStyle: 'italic',
  },
  metaValue: {
    fontWeight: '700',
    color: palette.text,
  },
});
