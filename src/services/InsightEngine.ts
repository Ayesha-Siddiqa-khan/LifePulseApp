import { differenceInCalendarDays, parseISO } from 'date-fns';

import { LifePulseState } from '@/types';
import { formatCurrency } from '@/utils/number';

export function buildRecommendations(state: LifePulseState) {
  const recommendations: string[] = [];
  const openGoals = state.goals.filter((goal) => !goal.completed);
  if (openGoals.length > 5) {
    recommendations.push(`Focus on the top 3 of your ${openGoals.length} open goals to reduce context switching.`);
  }
  const overdueBills = state.utilityBills.filter((bill) => bill.status === 'overdue');
  if (overdueBills.length) {
    recommendations.push(`Pay ${overdueBills.length} overdue bill${overdueBills.length > 1 ? 's' : ''} to avoid penalties.`);
  }
  const ledgerBalances: Record<number, number> = {};
  state.shopTransactions.forEach((tx) => {
    const delta = tx.type === 'purchase' ? tx.amount : -tx.amount;
    ledgerBalances[tx.shopkeeper_id] = (ledgerBalances[tx.shopkeeper_id] ?? 0) + delta;
  });
  const riskyKeeper = state.shopkeepers
    .map((keeper) => ({ keeper, balance: ledgerBalances[keeper.id] ?? 0 }))
    .filter((entry) => entry.balance > 1000)
    .sort((a, b) => b.balance - a.balance)[0];
  if (riskyKeeper) {
    recommendations.push(
      `Dues with ${riskyKeeper.keeper.name} crossed ${formatCurrency(riskyKeeper.balance)}. Plan a payment soon.`,
    );
  }
  const subscriptionTotal = state.subscriptions
    .filter((sub) => sub.status === 'active')
    .reduce((sum, sub) => sum + sub.amount, 0);
  if (subscriptionTotal > 0) {
    recommendations.push(
      `Active subscriptions total ${formatCurrency(subscriptionTotal)}. Review recurring services for savings.`,
    );
  }
  const landIncome = state.landTransactions
    .filter((tx) => tx.type === 'income')
    .reduce((sum, tx) => sum + tx.amount, 0);
  const landExpense = state.landTransactions
    .filter((tx) => tx.type === 'expense')
    .reduce((sum, tx) => sum + tx.amount, 0);
  if (landExpense > landIncome) {
    recommendations.push('Land plots ran at a loss recently. Check high-cost crops or seasons.');
  }
  const latestCycle = state.cycles.sort((a, b) => b.start_date.localeCompare(a.start_date))[0];
  if (latestCycle) {
    const diff = differenceInCalendarDays(new Date(), parseISO(latestCycle.start_date));
    if (diff > 35) {
      recommendations.push('No recent cycle logged. Consider updating the tracker for accurate predictions.');
    }
  }
  return recommendations.slice(0, 4);
}
