import { SQLiteDatabase } from 'expo-sqlite';

const statements = [
  `CREATE TABLE IF NOT EXISTS cycle_profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    summary TEXT
  );`,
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
    notes TEXT,
    profile_id INTEGER DEFAULT 1,
    FOREIGN KEY(profile_id) REFERENCES cycle_profiles(id) ON DELETE SET NULL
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
  `CREATE TABLE IF NOT EXISTS land_contracts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tenant_name TEXT NOT NULL,
    plot_name TEXT NOT NULL,
    contract_value REAL NOT NULL,
    advance_paid REAL DEFAULT 0,
    start_date TEXT,
    end_date TEXT,
    notes TEXT,
    status TEXT DEFAULT 'active'
  );`,
  `CREATE TABLE IF NOT EXISTS land_contract_payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contract_id INTEGER NOT NULL,
    amount REAL NOT NULL,
    note TEXT,
    date TEXT,
    created_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%S', 'now')),
    FOREIGN KEY(contract_id) REFERENCES land_contracts(id) ON DELETE CASCADE
  );`,
  `CREATE INDEX IF NOT EXISTS idx_land_contracts_status ON land_contracts(status);`,
  `CREATE INDEX IF NOT EXISTS idx_land_contracts_dates ON land_contracts(start_date, end_date);`,
  `CREATE INDEX IF NOT EXISTS idx_land_contract_payments_contract ON land_contract_payments(contract_id, date);`,
  `CREATE INDEX IF NOT EXISTS idx_utility_bills_due ON utility_bills(due_date);`,
  `CREATE INDEX IF NOT EXISTS idx_subscriptions_renewal ON subscriptions(next_renewal_date);`,
];

const migrations = [
  {
    sql: 'ALTER TABLE menstrual_cycles ADD COLUMN profile_id INTEGER DEFAULT 1',
    ignoreErrorIncludes: 'duplicate column name',
  },
];

const defaultProfiles = [
  { name: 'Ayesha', summary: 'Cycle buddy from Karachi' },
  { name: 'Sana', summary: 'Keeps a calm 30-day rhythm' },
  { name: 'Maira', summary: 'Needs gentle reminders' },
];

export const prepareDatabase = async (db: SQLiteDatabase) => {
  await db.runAsync('PRAGMA foreign_keys = ON;');
  for (const statement of statements) {
    await db.runAsync(statement);
  }
  for (const migration of migrations) {
    try {
      await db.runAsync(migration.sql);
    } catch (error) {
      if (!migration.ignoreErrorIncludes || !String(error).includes(migration.ignoreErrorIncludes)) {
        throw error;
      }
    }
  }
  await seedCycleProfiles(db);
};

const seedCycleProfiles = async (db: SQLiteDatabase) => {
  for (const profile of defaultProfiles) {
    await db.runAsync(
      `INSERT INTO cycle_profiles (name, summary)
       SELECT ?, ?
       WHERE NOT EXISTS (SELECT 1 FROM cycle_profiles WHERE name = ?)`,
      [profile.name, profile.summary ?? null, profile.name],
    );
  }
};
