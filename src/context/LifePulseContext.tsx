import { ReactNode, createContext, useCallback, useEffect, useMemo, useState } from 'react';
import * as SQLite from 'expo-sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';

import { prepareDatabase } from '@/db/schema';
import { initializeNotifications, scheduleReminders } from '@/services/NotificationService';
import { createBackupFile, restoreMostRecentBackup } from '@/services/BackupService';
import {
  CycleInput,
  Goal,
  GoalInput,
  LandPlot,
  LandTransaction,
  LandTransactionInput,
  MenstrualCycle,
  OnlineOrderInput,
  OnlineOrder,
  ShopTransactionInput,
  ShopTransaction,
  Shopkeeper,
  SubscriptionInput,
  Subscription,
  UtilityBill,
  UtilityBillInput,
  LifePulseState,
} from '@/types';

const initialState: LifePulseState = {
  goals: [],
  cycles: [],
  landPlots: [],
  landTransactions: [],
  shopkeepers: [],
  shopTransactions: [],
  utilityBills: [],
  onlineOrders: [],
  subscriptions: [],
};

interface LifePulseContextValue extends LifePulseState {
  ready: boolean;
  notificationsEnabled: boolean;
  addGoal: (input: GoalInput) => Promise<void>;
  toggleGoalCompletion: (id: number, completed: boolean) => Promise<void>;
  addCycle: (input: CycleInput) => Promise<void>;
  addLandTransaction: (input: LandTransactionInput) => Promise<void>;
  addShopTransaction: (input: ShopTransactionInput) => Promise<void>;
  addUtilityBill: (input: UtilityBillInput) => Promise<void>;
  toggleBillStatus: (id: number, status: UtilityBill['status']) => Promise<void>;
  addOnlineOrder: (input: OnlineOrderInput) => Promise<void>;
  addSubscription: (input: SubscriptionInput) => Promise<void>;
  toggleSubscriptionStatus: (id: number, status: Subscription['status']) => Promise<void>;
  createBackup: () => Promise<string | null>;
  restoreBackup: () => Promise<boolean>;
  refresh: () => Promise<void>;
}

export const LifePulseContext = createContext<LifePulseContextValue | null>(null);

export function LifePulseProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<SQLiteDatabase | null>(null);
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<LifePulseState>(initialState);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);

  const loadAll = useCallback(
    async (database?: SQLiteDatabase) => {
      const activeDb = database ?? db;
      if (!activeDb) return;

      try {
        const [
          goals,
          cycles,
          landPlots,
          landTransactions,
          shopkeepers,
          shopTransactions,
          utilityBills,
          onlineOrders,
          subscriptions,
        ] = await Promise.all([
          activeDb.getAllAsync<Goal>('SELECT * FROM goals ORDER BY completed, due_date ASC'),
          activeDb.getAllAsync<MenstrualCycle>('SELECT * FROM menstrual_cycles ORDER BY start_date DESC'),
          activeDb.getAllAsync<LandPlot>('SELECT * FROM land_plots ORDER BY name ASC'),
          activeDb.getAllAsync<LandTransaction>(
            'SELECT * FROM land_transactions ORDER BY date DESC LIMIT 200',
          ),
          activeDb.getAllAsync<Shopkeeper>('SELECT * FROM shopkeepers ORDER BY name ASC'),
          activeDb.getAllAsync<ShopTransaction>(
            'SELECT * FROM shop_transactions ORDER BY date DESC LIMIT 200',
          ),
          activeDb.getAllAsync<UtilityBill>('SELECT * FROM utility_bills ORDER BY due_date ASC'),
          activeDb.getAllAsync<OnlineOrder>('SELECT * FROM online_orders ORDER BY order_date DESC'),
          activeDb.getAllAsync<Subscription>('SELECT * FROM subscriptions ORDER BY next_renewal_date ASC'),
        ]);

        setState({
          goals,
          cycles,
          landPlots,
          landTransactions,
          shopkeepers,
          shopTransactions,
          utilityBills,
          onlineOrders,
          subscriptions,
        });
        setReady(true);
      } catch (error) {
        console.error('Failed to load data', error);
      }
    },
    [db],
  );

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const database = await SQLite.openDatabaseAsync('lifepulse.db');
        if (!mounted) return;
        await prepareDatabase(database);
        setDb(database);
        await loadAll(database);
      } catch (error) {
        console.error('Failed to open database', error);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [loadAll]);

  useEffect(() => {
    (async () => {
      const enabled = await initializeNotifications();
      setNotificationsEnabled(enabled);
    })();
  }, []);

  useEffect(() => {
    if (!ready || !notificationsEnabled) return;
    scheduleReminders(state).catch((error) => console.error('Failed to schedule reminders', error));
  }, [ready, notificationsEnabled, state]);

  const refresh = useCallback(async () => {
    await loadAll();
  }, [loadAll]);

  const addGoal = useCallback(
    async (input: GoalInput) => {
      if (!db) return;
      await db.runAsync(
        `INSERT INTO goals (title, description, due_date, due_time, category, priority, completed)
         VALUES (?, ?, ?, ?, ?, ?, 0)`,
        [
          input.title,
          input.description ?? null,
          input.dueDate ?? null,
          input.dueTime ?? null,
          input.category ?? null,
          input.priority ?? 'medium',
        ],
      );
      await loadAll();
    },
    [db, loadAll],
  );

  const toggleGoalCompletion = useCallback(
    async (id: number, completed: boolean) => {
      if (!db) return;
      await db.runAsync('UPDATE goals SET completed = ? WHERE id = ?', [completed ? 1 : 0, id]);
      await loadAll();
    },
    [db, loadAll],
  );

  const addCycle = useCallback(
    async (input: CycleInput) => {
      if (!db) return;
      await db.runAsync(
        `INSERT INTO menstrual_cycles (start_date, end_date, notes) VALUES (?, ?, ?)`,
        [input.startDate, input.endDate ?? null, input.notes ?? null],
      );
      await loadAll();
    },
    [db, loadAll],
  );

  const ensureLandPlot = useCallback(
    async (name: string) => {
      if (!db) return null;
      const existing = await db.getFirstAsync<LandPlot>('SELECT * FROM land_plots WHERE LOWER(name) = LOWER(?)', [
        name,
      ]);
      if (existing) return existing.id;
      const result = await db.runAsync('INSERT INTO land_plots (name) VALUES (?)', [name]);
      return result.lastInsertRowId ?? null;
    },
    [db],
  );

  const addLandTransaction = useCallback(
    async (input: LandTransactionInput) => {
      if (!db) return;
      const landId = await ensureLandPlot(input.plotName);
      if (!landId) return;
      await db.runAsync(
        `INSERT INTO land_transactions (land_id, type, crop, season, amount, date, category, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          landId,
          input.type,
          input.crop ?? null,
          input.season ?? null,
          input.amount,
          input.date,
          input.category ?? null,
          input.notes ?? null,
        ],
      );
      await loadAll();
    },
    [db, ensureLandPlot, loadAll],
  );

  const ensureShopkeeper = useCallback(
    async (name: string, shopName?: string) => {
      if (!db) return null;
      const existing = await db.getFirstAsync<Shopkeeper>('SELECT * FROM shopkeepers WHERE LOWER(name) = LOWER(?)', [
        name,
      ]);
      if (existing) return existing.id;
      const result = await db.runAsync('INSERT INTO shopkeepers (name, shop_name) VALUES (?, ?)', [
        name,
        shopName ?? null,
      ]);
      return result.lastInsertRowId ?? null;
    },
    [db],
  );

  const addShopTransaction = useCallback(
    async (input: ShopTransactionInput) => {
      if (!db) return;
      const shopkeeperId = await ensureShopkeeper(input.shopkeeperName, input.shopName);
      if (!shopkeeperId) return;
      await db.runAsync(
        `INSERT INTO shop_transactions (shopkeeper_id, type, amount, date, description)
         VALUES (?, ?, ?, ?, ?)`,
        [shopkeeperId, input.type, input.amount, input.date, input.description ?? null],
      );
      await loadAll();
    },
    [db, ensureShopkeeper, loadAll],
  );

  const addUtilityBill = useCallback(
    async (input: UtilityBillInput) => {
      if (!db) return;
      await db.runAsync(
        `INSERT INTO utility_bills (type, month, year, due_date, amount, status)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [input.type, input.month, input.year, input.dueDate, input.amount, input.status ?? 'pending'],
      );
      await loadAll();
    },
    [db, loadAll],
  );

  const toggleBillStatus = useCallback(
    async (id: number, status: UtilityBill['status']) => {
      if (!db) return;
      await db.runAsync('UPDATE utility_bills SET status = ? WHERE id = ?', [status, id]);
      await loadAll();
    },
    [db, loadAll],
  );

  const addOnlineOrder = useCallback(
    async (input: OnlineOrderInput) => {
      if (!db) return;
      await db.runAsync(
        `INSERT INTO online_orders (store, order_date, items, amount, payment_method, status)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          input.store,
          input.orderDate,
          input.items ?? null,
          input.amount,
          input.paymentMethod ?? null,
          input.status ?? 'ordered',
        ],
      );
      await loadAll();
    },
    [db, loadAll],
  );

  const addSubscription = useCallback(
    async (input: SubscriptionInput) => {
      if (!db) return;
      await db.runAsync(
        `INSERT INTO subscriptions (name, amount, cycle, next_renewal_date, payment_method, status)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          input.name,
          input.amount,
          input.cycle,
          input.nextRenewalDate,
          input.paymentMethod ?? null,
          input.status ?? 'active',
        ],
      );
      await loadAll();
    },
    [db, loadAll],
  );

  const toggleSubscriptionStatus = useCallback(
    async (id: number, status: Subscription['status']) => {
      if (!db) return;
      await db.runAsync('UPDATE subscriptions SET status = ? WHERE id = ?', [status, id]);
      await loadAll();
    },
    [db, loadAll],
  );

  const createBackup = useCallback(async () => {
    try {
      const path = await createBackupFile(state);
      return path;
    } catch (error) {
      console.error('Failed to create backup', error);
      return null;
    }
  }, [state]);

  const restoreBackup = useCallback(async () => {
    if (!db) return false;
    try {
      const restored = await restoreMostRecentBackup(db);
      if (restored) {
        await loadAll();
      }
      return restored;
    } catch (error) {
      console.error('Failed to restore backup', error);
      return false;
    }
  }, [db, loadAll]);

  const value = useMemo<LifePulseContextValue>(
    () => ({
      ready,
      notificationsEnabled,
      ...state,
      addGoal,
      toggleGoalCompletion,
      addCycle,
      addLandTransaction,
      addShopTransaction,
      addUtilityBill,
      toggleBillStatus,
      addOnlineOrder,
      addSubscription,
      toggleSubscriptionStatus,
      createBackup,
      restoreBackup,
      refresh,
    }),
    [
      ready,
      notificationsEnabled,
      state,
      addGoal,
      toggleGoalCompletion,
      addCycle,
      addLandTransaction,
      addShopTransaction,
      addUtilityBill,
      toggleBillStatus,
      addOnlineOrder,
      addSubscription,
      toggleSubscriptionStatus,
      createBackup,
      restoreBackup,
      refresh,
    ],
  );

  return <LifePulseContext.Provider value={value}>{children}</LifePulseContext.Provider>;
}
