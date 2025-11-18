import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';

import { LifePulseState } from '@/types';

const BACKUP_PREFIX = 'lifepulse-backup-';
const BACKUP_EXT = '.json';

interface BackupPayload {
  exportedAt: string;
  data: LifePulseState;
}

export async function createBackupFile(state: LifePulseState) {
  const directory = getWritableDirectory();
  if (!directory) {
    throw new Error('File system directory unavailable');
  }
  const fileName = `${BACKUP_PREFIX}${Date.now()}${BACKUP_EXT}`;
  const fileUri = `${directory}${fileName}`;
  const payload: BackupPayload = {
    exportedAt: new Date().toISOString(),
    data: state,
  };
  await FileSystem.writeAsStringAsync(fileUri, JSON.stringify(payload, null, 2));
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(fileUri, {
      dialogTitle: 'Share LifePulse backup',
    });
  }
  return fileUri;
}

export async function restoreMostRecentBackup(db: SQLiteDatabase) {
  const directory = getWritableDirectory();
  if (!directory) {
    return false;
  }
  const files = await FileSystem.readDirectoryAsync(directory);
  const backups = files.filter((name) => name.startsWith(BACKUP_PREFIX) && name.endsWith(BACKUP_EXT));
  if (backups.length === 0) {
    return false;
  }
  const latest = backups.sort().at(-1)!;
  const content = await FileSystem.readAsStringAsync(`${directory}${latest}`);
  const parsed: BackupPayload = JSON.parse(content);
  if (!parsed?.data) {
    return false;
  }
  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      DELETE FROM goals;
      DELETE FROM menstrual_cycles;
      DELETE FROM land_plots;
      DELETE FROM land_transactions;
      DELETE FROM shopkeepers;
      DELETE FROM shop_transactions;
      DELETE FROM utility_bills;
      DELETE FROM online_orders;
      DELETE FROM subscriptions;
    `);

    await insertGoals(db, parsed.data);
    await insertCycles(db, parsed.data);
    await insertLand(db, parsed.data);
    await insertLedger(db, parsed.data);
    await insertBills(db, parsed.data);
    await insertOrders(db, parsed.data);
    await insertSubscriptions(db, parsed.data);
  });
  return true;
}

function getWritableDirectory() {
  const directories = FileSystem as unknown as {
    documentDirectory?: string | null;
    cacheDirectory?: string | null;
  };
  return directories.documentDirectory ?? directories.cacheDirectory ?? null;
}

async function insertGoals(db: SQLiteDatabase, state: LifePulseState) {
  for (const goal of state.goals) {
    await db.runAsync(
      `INSERT OR REPLACE INTO goals (id, title, description, due_date, due_time, category, priority, completed)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        goal.id,
        goal.title,
        goal.description ?? null,
        goal.due_date ?? null,
        goal.due_time ?? null,
        goal.category ?? null,
        goal.priority ?? 'medium',
        goal.completed ?? 0,
      ],
    );
  }
}

async function insertCycles(db: SQLiteDatabase, state: LifePulseState) {
  for (const cycle of state.cycles) {
    await db.runAsync(
      `INSERT OR REPLACE INTO menstrual_cycles (id, start_date, end_date, notes)
       VALUES (?, ?, ?, ?)`,
      [cycle.id, cycle.start_date, cycle.end_date ?? null, cycle.notes ?? null],
    );
  }
}

async function insertLand(db: SQLiteDatabase, state: LifePulseState) {
  for (const plot of state.landPlots) {
    await db.runAsync(
      `INSERT OR REPLACE INTO land_plots (id, name, location, area, notes) VALUES (?, ?, ?, ?, ?)`,
      [plot.id, plot.name, plot.location ?? null, plot.area ?? null, plot.notes ?? null],
    );
  }
  for (const tx of state.landTransactions) {
    await db.runAsync(
      `INSERT OR REPLACE INTO land_transactions
        (id, land_id, type, crop, season, amount, date, category, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        tx.id,
        tx.land_id,
        tx.type,
        tx.crop ?? null,
        tx.season ?? null,
        tx.amount,
        tx.date,
        tx.category ?? null,
        tx.notes ?? null,
      ],
    );
  }
}

async function insertLedger(db: SQLiteDatabase, state: LifePulseState) {
  for (const keeper of state.shopkeepers) {
    await db.runAsync(
      `INSERT OR REPLACE INTO shopkeepers (id, name, shop_name, contact) VALUES (?, ?, ?, ?)`,
      [keeper.id, keeper.name, keeper.shop_name ?? null, keeper.contact ?? null],
    );
  }
  for (const tx of state.shopTransactions) {
    await db.runAsync(
      `INSERT OR REPLACE INTO shop_transactions (id, shopkeeper_id, type, amount, date, description)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [tx.id, tx.shopkeeper_id, tx.type, tx.amount, tx.date, tx.description ?? null],
    );
  }
}

async function insertBills(db: SQLiteDatabase, state: LifePulseState) {
  for (const bill of state.utilityBills) {
    await db.runAsync(
      `INSERT OR REPLACE INTO utility_bills (id, type, month, year, due_date, amount, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [bill.id, bill.type, bill.month, bill.year, bill.due_date, bill.amount, bill.status],
    );
  }
}

async function insertOrders(db: SQLiteDatabase, state: LifePulseState) {
  for (const order of state.onlineOrders) {
    await db.runAsync(
      `INSERT OR REPLACE INTO online_orders (id, store, order_date, items, amount, payment_method, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        order.id,
        order.store,
        order.order_date,
        order.items ?? null,
        order.amount,
        order.payment_method ?? null,
        order.status,
      ],
    );
  }
}

async function insertSubscriptions(db: SQLiteDatabase, state: LifePulseState) {
  for (const sub of state.subscriptions) {
    await db.runAsync(
      `INSERT OR REPLACE INTO subscriptions (id, name, amount, cycle, next_renewal_date, payment_method, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [sub.id, sub.name, sub.amount, sub.cycle, sub.next_renewal_date, sub.payment_method ?? null, sub.status],
    );
  }
}
