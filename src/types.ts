export type Priority = 'low' | 'medium' | 'high';

export interface Goal {
  id: number;
  title: string;
  description?: string | null;
  due_date?: string | null;
  due_time?: string | null;
  category?: string | null;
  priority: Priority;
  completed: number;
}

export interface GoalInput {
  title: string;
  description?: string;
  dueDate?: string;
  dueTime?: string;
  category?: string;
  priority?: Priority;
}

export interface MenstrualCycle {
  id: number;
  start_date: string;
  end_date?: string | null;
  notes?: string | null;
}

export interface CycleInput {
  startDate: string;
  endDate?: string;
  notes?: string;
}

export interface LandPlot {
  id: number;
  name: string;
  location?: string | null;
  area?: string | null;
  notes?: string | null;
}

export interface LandTransaction {
  id: number;
  land_id: number;
  type: 'income' | 'expense';
  crop?: string | null;
  season?: string | null;
  amount: number;
  date: string;
  category?: string | null;
  notes?: string | null;
}

export interface LandTransactionInput {
  plotName: string;
  type: 'income' | 'expense';
  amount: number;
  date: string;
  crop?: string;
  season?: string;
  category?: string;
  notes?: string;
}

export interface Shopkeeper {
  id: number;
  name: string;
  shop_name?: string | null;
  contact?: string | null;
}

export interface ShopTransaction {
  id: number;
  shopkeeper_id: number;
  type: 'purchase' | 'payment';
  amount: number;
  date: string;
  description?: string | null;
}

export interface ShopTransactionInput {
  shopkeeperName: string;
  shopName?: string;
  type: 'purchase' | 'payment';
  amount: number;
  date: string;
  description?: string;
}

export interface UtilityBill {
  id: number;
  type: string;
  month: number;
  year: number;
  due_date: string;
  amount: number;
  status: 'pending' | 'paid' | 'overdue';
}

export interface UtilityBillInput {
  type: string;
  month: number;
  year: number;
  dueDate: string;
  amount: number;
  status?: 'pending' | 'paid' | 'overdue';
}

export interface OnlineOrder {
  id: number;
  store: string;
  order_date: string;
  items?: string | null;
  amount: number;
  payment_method?: string | null;
  status: 'ordered' | 'shipped' | 'delivered';
}

export interface OnlineOrderInput {
  store: string;
  orderDate: string;
  items?: string;
  amount: number;
  paymentMethod?: string;
  status?: 'ordered' | 'shipped' | 'delivered';
}

export interface Subscription {
  id: number;
  name: string;
  amount: number;
  cycle: string;
  next_renewal_date: string;
  payment_method?: string | null;
  status: 'active' | 'paused';
}

export interface SubscriptionInput {
  name: string;
  amount: number;
  cycle: string;
  nextRenewalDate: string;
  paymentMethod?: string;
  status?: 'active' | 'paused';
}

export interface DashboardSummary {
  upcomingGoals: Goal[];
  overdueGoals: Goal[];
  upcomingBills: UtilityBill[];
  activeSubscriptions: Subscription[];
  predictedCycleDate?: string;
  totalLandIncome: number;
  totalLandExpense: number;
  shopBalanceByKeeper: Record<string, number>;
}

export interface LifePulseState {
  goals: Goal[];
  cycles: MenstrualCycle[];
  landPlots: LandPlot[];
  landTransactions: LandTransaction[];
  shopkeepers: Shopkeeper[];
  shopTransactions: ShopTransaction[];
  utilityBills: UtilityBill[];
  onlineOrders: OnlineOrder[];
  subscriptions: Subscription[];
}
