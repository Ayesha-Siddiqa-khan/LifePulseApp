import { SQLiteDatabase } from 'expo-sqlite';

const statements = [
  `CREATE TABLE IF NOT EXISTS goals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT,
    due_date TEXT,
    due_time TEXT,
    category TEXT,
    priority TEXT DEFAULT 'medium',
    completed INTEGER DEFAULT 0
  );`,
  `CREATE TABLE IF NOT EXISTS menstrual_cycles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    start_date TEXT NOT NULL,
    end_date TEXT,
    notes TEXT
  );`,
  `CREATE TABLE IF NOT EXISTS land_plots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    location TEXT,
    area TEXT,
    notes TEXT
  );`,
  `CREATE TABLE IF NOT EXISTS land_transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    land_id INTEGER NOT NULL,
    type TEXT NOT NULL,
    crop TEXT,
    season TEXT,
    amount REAL NOT NULL,
    date TEXT NOT NULL,
    category TEXT,
    notes TEXT,
    FOREIGN KEY(land_id) REFERENCES land_plots(id) ON DELETE CASCADE
  );`,
  `CREATE TABLE IF NOT EXISTS shopkeepers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    shop_name TEXT,
    contact TEXT
  );`,
  `CREATE TABLE IF NOT EXISTS shop_transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    shopkeeper_id INTEGER NOT NULL,
    type TEXT NOT NULL,
    amount REAL NOT NULL,
    date TEXT NOT NULL,
    description TEXT,
    FOREIGN KEY(shopkeeper_id) REFERENCES shopkeepers(id) ON DELETE CASCADE
  );`,
  `CREATE TABLE IF NOT EXISTS utility_bills (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    month INTEGER NOT NULL,
    year INTEGER NOT NULL,
    due_date TEXT NOT NULL,
    amount REAL NOT NULL,
    status TEXT DEFAULT 'pending'
  );`,
  `CREATE TABLE IF NOT EXISTS online_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    store TEXT NOT NULL,
    order_date TEXT NOT NULL,
    items TEXT,
    amount REAL NOT NULL,
    payment_method TEXT,
    status TEXT DEFAULT 'ordered'
  );`,
  `CREATE TABLE IF NOT EXISTS subscriptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    amount REAL NOT NULL,
    cycle TEXT NOT NULL,
    next_renewal_date TEXT NOT NULL,
    payment_method TEXT,
    status TEXT DEFAULT 'active'
  );`,
];

export const prepareDatabase = async (db: SQLiteDatabase) => {
  await db.execAsync('PRAGMA foreign_keys = ON;');
  for (const statement of statements) {
    await db.execAsync(statement);
  }
};
