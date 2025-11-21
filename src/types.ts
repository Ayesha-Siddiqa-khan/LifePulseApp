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
  profile_id?: number | null;
}

export interface CycleInput {
  startDate: string;
  endDate?: string;
  notes?: string;
  profileId: number;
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

export interface LandContract {
  id: number;
  tenant_name: string;
  plot_name: string;
  contract_value: number;
  advance_paid: number;
  start_date?: string | null;
  end_date?: string | null;
  notes?: string | null;
  status: 'active' | 'completed';
}

export interface LandContractPayment {
  id: number;
  contract_id: number;
  amount: number;
  note?: string | null;
  date?: string | null;
}

export interface LandContractInput {
  tenantName: string;
  plotName: string;
  contractValue: number;
  advancePaid?: number;
  startDate?: string;
  endDate?: string;
  notes?: string;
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

export interface CycleProfile {
  id: number;
  name: string;
  summary?: string | null;
}

export interface LifePulseState {
  goals: Goal[];
  cycles: MenstrualCycle[];
  cycleProfiles: CycleProfile[];
  landPlots: LandPlot[];
  landTransactions: LandTransaction[];
  landContracts: LandContract[];
  landContractPayments: LandContractPayment[];
  shopkeepers: Shopkeeper[];
  shopTransactions: ShopTransaction[];
  utilityBills: UtilityBill[];
  onlineOrders: OnlineOrder[];
  subscriptions: Subscription[];
}

export interface BackupInspection {
  name: string;
  uri: string;
  size: number;
  valid: boolean;
  reason?: string;
  modified?: number | null;
}

export interface RestoreResult {
  ok: boolean;
  path?: string | null;
  error?: string;
  details?: string;
  warning?: string;
}

export interface ClearResult {
  ok: boolean;
  backupPath?: string | null;
  warning?: string;
  error?: string;
  details?: string;
}

export interface LifePulseContextValue extends LifePulseState {
  ready: boolean;
  notificationsEnabled: boolean;
  addCycleProfile: (input: { name: string; summary?: string }) => Promise<number | null>;
  updateCycleProfile: (id: number, input: { name: string; summary?: string }) => Promise<void>;
  deleteCycleProfile: (id: number) => Promise<void>;
  addGoal: (input: GoalInput) => Promise<void>;
  toggleGoalCompletion: (id: number, completed: boolean) => Promise<void>;
  addCycle: (input: CycleInput) => Promise<void>;
  addLandTransaction: (input: LandTransactionInput) => Promise<void>;
  addLandContract: (input: LandContractInput) => Promise<void>;
  recordContractPayment: (id: number, paidAmount: number) => Promise<void>;
  addShopTransaction: (input: ShopTransactionInput) => Promise<void>;
  addUtilityBill: (input: UtilityBillInput) => Promise<void>;
  toggleBillStatus: (id: number, status: UtilityBill['status']) => Promise<void>;
  addOnlineOrder: (input: OnlineOrderInput) => Promise<void>;
  addSubscription: (input: SubscriptionInput) => Promise<void>;
  toggleSubscriptionStatus: (id: number, status: Subscription['status']) => Promise<void>;
  createBackup: () => Promise<{ path: string | null; error?: string }>;
  exportBackup: () => Promise<{
    ok: boolean;
    shared: boolean;
    path: string | null;
    error?: string;
    dbBackupPath?: string | null;
  }>;
  restoreBackup: () => Promise<RestoreResult>;
  verifyBackups: () => Promise<BackupInspection[]>;
  clearData: () => Promise<ClearResult>;
  refresh: () => Promise<void>;
}
