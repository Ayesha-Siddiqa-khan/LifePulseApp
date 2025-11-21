import { ReactNode, createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as SQLite from 'expo-sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';

import { prepareDatabase } from '@/db/schema';
import { initializeNotifications, scheduleReminders } from '@/services/NotificationService';
import {
  createBackupFile,
  createLocalBackupSnapshot,
  exportOrShareBackup,
  restoreMostRecentBackup,
  verifyStoredDbBackups,
} from '@/services/BackupService';
import {
  CycleInput,
  Goal,
  GoalInput,
  CycleProfile,
  LandPlot,
  LandTransaction,
  LandTransactionInput,
  LandContract,
  LandContractInput,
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
  LandContractPayment,
  LifePulseContextValue,
} from '@/types';

const initialState: LifePulseState = {
  goals: [],
  cycles: [],
  cycleProfiles: [],
  landPlots: [],
  landTransactions: [],
  landContracts: [],
  landContractPayments: [],
  shopkeepers: [],
  shopTransactions: [],
  utilityBills: [],
  onlineOrders: [],
  subscriptions: [],
};

export const LifePulseContext = createContext<LifePulseContextValue | null>(null);

const DATABASE_NAME = 'lifepulse.db';

export function LifePulseProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<LifePulseState>(initialState);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const dbRef = useRef<SQLiteDatabase | null>(null);

  const loadAll = useCallback(
    async (database?: SQLiteDatabase) => {
      const activeDb = database ?? dbRef.current;
      if (!activeDb) return;

      try {
        const goals = await activeDb.getAllAsync<Goal>(
          'SELECT * FROM goals ORDER BY completed, due_date ASC',
        );
        const cycles = await activeDb.getAllAsync<MenstrualCycle>(
          'SELECT * FROM menstrual_cycles ORDER BY start_date DESC',
        );
        const cycleProfiles = await activeDb.getAllAsync<CycleProfile>(
          'SELECT * FROM cycle_profiles ORDER BY id ASC',
        );
        const landPlots = await activeDb.getAllAsync<LandPlot>(
          'SELECT * FROM land_plots ORDER BY name ASC',
        );
        const landTransactions = await activeDb.getAllAsync<LandTransaction>(
          'SELECT * FROM land_transactions ORDER BY date DESC LIMIT 200',
        );
        const landContracts = await activeDb.getAllAsync<LandContract>(
          'SELECT * FROM land_contracts ORDER BY start_date DESC',
        );
        const shopkeepers = await activeDb.getAllAsync<Shopkeeper>(
          'SELECT * FROM shopkeepers ORDER BY name ASC',
        );
        const shopTransactions = await activeDb.getAllAsync<ShopTransaction>(
          'SELECT * FROM shop_transactions ORDER BY date DESC LIMIT 200',
        );
        const utilityBills = await activeDb.getAllAsync<UtilityBill>(
          'SELECT * FROM utility_bills ORDER BY due_date ASC',
        );
        const onlineOrders = await activeDb.getAllAsync<OnlineOrder>(
          'SELECT * FROM online_orders ORDER BY order_date DESC',
        );
        const subscriptions = await activeDb.getAllAsync<Subscription>(
          'SELECT * FROM subscriptions ORDER BY next_renewal_date ASC',
        );
        const landContractPayments = await activeDb.getAllAsync<LandContractPayment>(
          'SELECT * FROM land_contract_payments ORDER BY date DESC, id DESC LIMIT 200',
        );

        setState({
          goals,
          cycles,
          cycleProfiles,
          landPlots,
          landTransactions,
          landContracts,
          landContractPayments,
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
    [],
  );

  const openDatabase = useCallback(async () => {
    const options = { useNewConnection: true };
    try {
      return await SQLite.openDatabaseAsync(DATABASE_NAME, options);
    } catch (error) {
      console.error('openDatabaseAsync failed, retrying with sync fallback', error);
      try {
        return SQLite.openDatabaseSync(DATABASE_NAME, options);
      } catch (syncError) {
        console.error('openDatabaseSync also failed', syncError);
        throw syncError;
      }
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const database = await openDatabase();
        if (!mounted) return;
        await prepareDatabase(database);
        dbRef.current = database;
        await loadAll(database);
      } catch (error) {
        console.error('Failed to open database', error);
      }
    })();
    return () => {
      mounted = false;
      const currentDb = dbRef.current;
      if (currentDb) {
        currentDb.closeAsync().catch(() => {});
        dbRef.current = null;
      }
    };
  }, [loadAll, openDatabase]);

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

  const addCycleProfile = useCallback(
    async (input: { name: string; summary?: string }) => {
      const database = dbRef.current;
      if (!database) return null;
      const result = await database.runAsync(
        `INSERT INTO cycle_profiles (name, summary) VALUES (?, ?)`,
        [input.name, input.summary ?? null],
      );
      await loadAll();
      return result.lastInsertRowId ?? null;
    },
    [loadAll],
  );

  const updateCycleProfile = useCallback(
    async (id: number, input: { name: string; summary?: string }) => {
      const database = dbRef.current;
      if (!database) return;
      await database.runAsync(`UPDATE cycle_profiles SET name = ?, summary = ? WHERE id = ?`, [
        input.name,
        input.summary ?? null,
        id,
      ]);
      await loadAll();
    },
    [loadAll],
  );

  const deleteCycleProfile = useCallback(
    async (id: number) => {
      const database = dbRef.current;
      if (!database) return;
      await database.runAsync(`DELETE FROM cycle_profiles WHERE id = ?`, [id]);
      await loadAll();
    },
    [loadAll],
  );

  const addGoal = useCallback(
    async (input: GoalInput) => {
      const database = dbRef.current;
      if (!database) return;
      await database.runAsync(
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
    [loadAll],
  );

  const toggleGoalCompletion = useCallback(
    async (id: number, completed: boolean) => {
      const database = dbRef.current;
      if (!database) return;
      await database.runAsync('UPDATE goals SET completed = ? WHERE id = ?', [completed ? 1 : 0, id]);
      await loadAll();
    },
    [loadAll],
  );

  const addCycle = useCallback(
    async (input: CycleInput) => {
      const database = dbRef.current;
      if (!database) return;
      await database.runAsync(
        `INSERT INTO menstrual_cycles (start_date, end_date, notes, profile_id) VALUES (?, ?, ?, ?)`,
        [input.startDate, input.endDate ?? null, input.notes ?? null, input.profileId],
      );
      await loadAll();
    },
    [loadAll],
  );

  const ensureLandPlot = useCallback(
    async (name: string) => {
      const database = dbRef.current;
      if (!database) return null;
      const existing = await database.getFirstAsync<LandPlot>(
        'SELECT * FROM land_plots WHERE LOWER(name) = LOWER(?)',
        [name],
      );
      if (existing) return existing.id;
      const result = await database.runAsync('INSERT INTO land_plots (name) VALUES (?)', [name]);
      return result.lastInsertRowId ?? null;
    },
    [],
  );

  const addLandTransaction = useCallback(
    async (input: LandTransactionInput) => {
      const database = dbRef.current;
      if (!database) return;
      const landId = await ensureLandPlot(input.plotName);
      if (!landId) return;
      await database.runAsync(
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
    [ensureLandPlot, loadAll],
  );

  const addLandContract = useCallback(
    async (input: LandContractInput) => {
      const database = dbRef.current;
      if (!database) return;
      await database.runAsync(
        `INSERT INTO land_contracts
         (tenant_name, plot_name, contract_value, advance_paid, start_date, end_date, notes, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'active')`,
        [
          input.tenantName,
          input.plotName,
          input.contractValue,
          input.advancePaid ?? 0,
          input.startDate ?? null,
          input.endDate ?? null,
          input.notes ?? null,
        ],
      );
      await loadAll();
    },
    [loadAll],
  );

  const recordContractPayment = useCallback(
    async (id: number, paidAmount: number, note?: string) => {
      const database = dbRef.current;
      if (!database) return;
      await database.withTransactionAsync(async () => {
        await database.runAsync('UPDATE land_contracts SET advance_paid = advance_paid + ? WHERE id = ?', [
          paidAmount,
          id,
        ]);
        await database.runAsync(
          `INSERT INTO land_contract_payments (contract_id, amount, note, date)
           VALUES (?, ?, ?, ?)`,
          [id, paidAmount, note ?? null, new Date().toISOString()],
        );
      });
      await loadAll();
    },
    [loadAll],
  );

  const ensureShopkeeper = useCallback(
    async (name: string, shopName?: string) => {
      const database = dbRef.current;
      if (!database) return null;
      const existing = await database.getFirstAsync<Shopkeeper>(
        'SELECT * FROM shopkeepers WHERE LOWER(name) = LOWER(?)',
        [name],
      );
      if (existing) return existing.id;
      const result = await database.runAsync('INSERT INTO shopkeepers (name, shop_name) VALUES (?, ?)', [
        name,
        shopName ?? null,
      ]);
      return result.lastInsertRowId ?? null;
    },
    [],
  );

  const addShopTransaction = useCallback(
    async (input: ShopTransactionInput) => {
      const database = dbRef.current;
      if (!database) return;
      const shopkeeperId = await ensureShopkeeper(input.shopkeeperName, input.shopName);
      if (!shopkeeperId) return;
      await database.runAsync(
        `INSERT INTO shop_transactions (shopkeeper_id, type, amount, date, description)
         VALUES (?, ?, ?, ?, ?)`,
        [shopkeeperId, input.type, input.amount, input.date, input.description ?? null],
      );
      await loadAll();
    },
    [ensureShopkeeper, loadAll],
  );

  const addUtilityBill = useCallback(
    async (input: UtilityBillInput) => {
      const database = dbRef.current;
      if (!database) return;
      await database.runAsync(
        `INSERT INTO utility_bills (type, month, year, due_date, amount, status)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [input.type, input.month, input.year, input.dueDate, input.amount, input.status ?? 'pending'],
      );
      await loadAll();
    },
    [loadAll],
  );

  const toggleBillStatus = useCallback(
    async (id: number, status: UtilityBill['status']) => {
      const database = dbRef.current;
      if (!database) return;
      await database.runAsync('UPDATE utility_bills SET status = ? WHERE id = ?', [status, id]);
      await loadAll();
    },
    [loadAll],
  );

  const addOnlineOrder = useCallback(
    async (input: OnlineOrderInput) => {
      const database = dbRef.current;
      if (!database) return;
      await database.runAsync(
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
    [loadAll],
  );

  const addSubscription = useCallback(
    async (input: SubscriptionInput) => {
      const database = dbRef.current;
      if (!database) return;
      await database.runAsync(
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
    [loadAll],
  );

  const toggleSubscriptionStatus = useCallback(
    async (id: number, status: Subscription['status']) => {
      const database = dbRef.current;
      if (!database) return;
      await database.runAsync('UPDATE subscriptions SET status = ? WHERE id = ?', [status, id]);
      await loadAll();
    },
    [loadAll],
  );

  const createBackup = useCallback(async () => {
    try {
      const path = await createBackupFile(state);
      return { path, error: undefined };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error('Failed to create backup', error);
      return { path: null, error: message };
    }
  }, [state]);

  const exportBackup = useCallback(async () => {
    try {
      const result = await exportOrShareBackup(state);
      return {
        ok: result.ok,
        shared: result.shared ?? false,
        path: result.path ?? null,
        error: result.error,
        dbBackupPath: result.dbBackupPath ?? null,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error('Failed to export backup', error);
      return { ok: false, shared: false, path: null, error: message };
    }
  }, [state]);

  const restoreBackup = useCallback(async () => {
    const database = dbRef.current;
    if (!database) return { ok: false, error: 'Database is not ready yet.' };
    try {
      const restored = await restoreMostRecentBackup(database, state);
      if (restored.ok) {
        await loadAll();
      }
      return restored;
    } catch (error) {
      console.error('Failed to restore backup', error);
      const message = error instanceof Error ? error.message : String(error);
      return { ok: false, error: 'Unexpected error while restoring backup.', details: message };
    }
  }, [loadAll, state]);

  const verifyBackups = useCallback(async () => {
    try {
      return await verifyStoredDbBackups();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error('Backup verification failed', error);
      return [{ name: 'Verification failed', uri: 'unavailable', size: 0, valid: false, reason: message }];
    }
  }, []);

  const clearData = useCallback(async () => {
    const database = dbRef.current;
    if (!database) return { ok: false, error: 'Database is not ready yet.' };

    let backupPath: string | null = null;
    let backupError: string | undefined;
    let warning: string | undefined;

    try {
      backupPath = await createLocalBackupSnapshot(state);
    } catch (error) {
      backupError = error instanceof Error ? error.message : String(error);
      console.warn('Pre-clear backup failed', error);
    }

    if (!backupPath) {
      const inspections = await verifyStoredDbBackups();
      const hasValidBackup = inspections.some((item) => item.valid);
      if (!hasValidBackup) {
        return {
          ok: false,
          error: 'Reset blocked: could not create a backup and no valid backups exist.',
          details: backupError,
        };
      }
      warning = 'Used previous backups as fallback; new backup failed.';
    }

    try {
      await database.withTransactionAsync(async () => {
        await database.runAsync('DELETE FROM cycle_profiles;');
        await database.runAsync('DELETE FROM goals;');
        await database.runAsync('DELETE FROM menstrual_cycles;');
        await database.runAsync('DELETE FROM land_plots;');
        await database.runAsync('DELETE FROM land_transactions;');
        await database.runAsync('DELETE FROM land_contract_payments;');
        await database.runAsync('DELETE FROM shopkeepers;');
        await database.runAsync('DELETE FROM shop_transactions;');
        await database.runAsync('DELETE FROM utility_bills;');
        await database.runAsync('DELETE FROM online_orders;');
        await database.runAsync('DELETE FROM subscriptions;');
        await database.runAsync('DELETE FROM land_contracts;');
      });
      setState(initialState);
      return { ok: true, backupPath, warning };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { ok: false, backupPath, error: 'Failed to clear data.', details: message };
    }
  }, [state, verifyStoredDbBackups]);

  const value = useMemo<LifePulseContextValue>(
    () => ({
      ready,
      notificationsEnabled,
      ...state,
      addCycleProfile,
      updateCycleProfile,
      deleteCycleProfile,
      addGoal,
      toggleGoalCompletion,
      addCycle,
      addLandTransaction,
      addLandContract,
      recordContractPayment,
      addShopTransaction,
      addUtilityBill,
      toggleBillStatus,
      addOnlineOrder,
      addSubscription,
      toggleSubscriptionStatus,
      createBackup,
      exportBackup,
      restoreBackup,
      verifyBackups,
      clearData,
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
      addLandContract,
      recordContractPayment,
      addShopTransaction,
      addUtilityBill,
      toggleBillStatus,
      addOnlineOrder,
      addSubscription,
      toggleSubscriptionStatus,
      createBackup,
      exportBackup,
      restoreBackup,
      verifyBackups,
      clearData,
      refresh,
      addCycleProfile,
      updateCycleProfile,
      deleteCycleProfile,
    ],
  );

  return <LifePulseContext.Provider value={value}>{children}</LifePulseContext.Provider>;
}
