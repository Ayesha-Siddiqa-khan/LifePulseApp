import * as Application from 'expo-application';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform, Share } from 'react-native';

import { BackupInspection, LifePulseState, RestoreResult } from '@/types';

const BACKUP_PREFIX = 'lifepulse-backup-';
const BACKUP_EXT = '.json';
const DB_BACKUP_EXT = '.db';
const SQLITE_MAGIC_B64 = 'U1FMaXRlIGZvcm1hdCAz';
const SAF_HINT = 'Pick a writable folder (e.g., Documents) if Downloads is blocked.';
const DEFAULT_DB_NAME = 'lifepulse.db';
const SQLITE_DIR = 'SQLite';
const BACKUP_PROBE_FILE = '__lifepulse-probe.txt';
const SAFETY_PREFIX = `${BACKUP_PREFIX}safety-`;

interface BackupPayload {
  exportedAt: string;
  data: LifePulseState;
}

interface LocatedBackup {
  name: string;
  uri: string;
  directory: string;
  size: number;
  modified?: number | null;
}

const addSlash = (dir: string) => (dir.endsWith('/') ? dir : `${dir}/`);

async function fileExists(uri: string | null | undefined) {
  if (!uri) return false;
  try {
    const info = await FileSystem.getInfoAsync(uri);
    return info.exists;
  } catch {
    return false;
  }
}

async function ensureDirectoryExists(directory: string) {
  const normalized = addSlash(directory);
  const info = await FileSystem.getInfoAsync(normalized);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(normalized, { intermediates: true });
  }
  return normalized;
}

async function getWritableDirectory(): Promise<{ path: string | null; error?: string }> {
  const candidates = await getWritableDirectoryCandidates();
  const errors: string[] = [];
  for (const candidate of candidates) {
    const normalized = addSlash(candidate);
    try {
      await ensureDirectoryExists(normalized);
      const probe = `${normalized}${BACKUP_PROBE_FILE}`;
      await FileSystem.writeAsStringAsync(probe, 'ok');
      await FileSystem.deleteAsync(probe, { idempotent: true });
      return { path: normalized };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      errors.push(`${normalized}: ${message}`);
    }
  }
  return { path: null, error: errors.join('; ') };
}

async function ensureLocalBackupCopy(fileName: string, content: string) {
  const { path, error } = await getWritableDirectory();
  if (!path) {
    throw new Error(error ?? 'No writable backup directory found.');
  }
  const target = `${addSlash(path)}${fileName}`;
  await FileSystem.writeAsStringAsync(target, content);
  return target;
}

async function listBackupFiles(extensions: string[]): Promise<{ files: LocatedBackup[]; errors: string[] }> {
  const candidates = await getWritableDirectoryCandidates();
  const errors: string[] = [];
  const files: LocatedBackup[] = [];

  for (const directory of candidates) {
    const normalized = addSlash(directory);
    try {
      const info = await FileSystem.getInfoAsync(normalized);
      if (!info.exists || !info.isDirectory) continue;
      const entries = await FileSystem.readDirectoryAsync(normalized);
      for (const entry of entries) {
        if (!extensions.some((ext) => entry.endsWith(ext))) continue;
        const info = await FileSystem.getInfoAsync(`${normalized}${entry}`);
        files.push({
          name: entry,
          directory: normalized,
          uri: `${normalized}${entry}`,
          size: info.size ?? 0,
          modified: info.modificationTime ?? null,
        });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      errors.push(`${normalized}: ${message}`);
    }
  }

  return { files, errors };
}

async function inspectSqliteFile(entry: LocatedBackup): Promise<BackupInspection> {
  try {
    const info = await FileSystem.getInfoAsync(entry.uri);
    if (!info.exists) {
      return {
        name: entry.name,
        uri: entry.uri,
        valid: false,
        size: 0,
        reason: 'File not found',
        modified: entry.modified ?? null,
      };
    }
    const size = info.size ?? 0;
    const headerBase64 = await FileSystem.readAsStringAsync(entry.uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const hasMagic = headerBase64.startsWith(SQLITE_MAGIC_B64);
    return {
      name: entry.name,
      uri: entry.uri,
      size,
      valid: hasMagic && size > 0,
      reason: hasMagic ? (size > 0 ? undefined : 'File is empty') : 'Invalid SQLite header',
      modified: entry.modified ?? info.modificationTime ?? null,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      name: entry.name,
      uri: entry.uri,
      valid: false,
      size: entry.size,
      reason: message,
      modified: entry.modified ?? null,
    };
  }
}

async function copyIfExists(from: string, to: string) {
  if (await fileExists(from)) {
    await FileSystem.copyAsync({ from, to });
  }
}

function getDatabaseCandidatePaths(dbName: string) {
  const docDir = FileSystem.documentDirectory ? addSlash(FileSystem.documentDirectory) : null;
  const baseDirs = docDir
    ? [`${docDir}${SQLITE_DIR}/`, `${docDir}databases/`, `${docDir}`]
    : [];
  return baseDirs.map((dir) => `${dir}${dbName}`);
}

async function findDatabaseFile(dbName: string) {
  const candidates = getDatabaseCandidatePaths(dbName);
  for (const uri of candidates) {
    if (await fileExists(uri)) {
      return uri;
    }
  }
  return null;
}

async function createDatabaseSnapshot(dbName = DEFAULT_DB_NAME) {
  const source = await findDatabaseFile(dbName);
  if (!source) {
    throw new Error('Database file not found to backup.');
  }
  const { path, error } = await getWritableDirectory();
  if (!path) {
    throw new Error(error ?? 'No writable directory to store database backup.');
  }
  const target = `${path}${BACKUP_PREFIX}${Date.now()}${DB_BACKUP_EXT}`;
  await FileSystem.copyAsync({ from: source, to: target });
  await copyIfExists(`${source}-wal`, `${target}-wal`);
  await copyIfExists(`${source}-shm`, `${target}-shm`);
  return target;
}

export async function verifyStoredDbBackups(): Promise<BackupInspection[]> {
  const { files, errors } = await listBackupFiles([DB_BACKUP_EXT]);
  const results: BackupInspection[] = [];
  for (const file of files) {
    results.push(await inspectSqliteFile(file));
  }
  if (!files.length && errors.length) {
    results.push({
      name: 'No backups readable',
      uri: 'unavailable',
      size: 0,
      valid: false,
      reason: errors.join('; '),
    });
  }
  return results
    .map((item) => ({
      ...item,
      modified: item.modified ?? parseTimestampFromName(item.name) ?? null,
    }))
    .sort((a, b) => (b.modified ?? 0) - (a.modified ?? 0) || b.size - a.size);
}

export async function createBackupFile(state: LifePulseState) {
  const { fileName, content } = buildBackupPayload(state);

  const errors: string[] = [];
  let localCopy: string | null = null;

  try {
    localCopy = await ensureLocalBackupCopy(fileName, content);
  } catch (localErr) {
    const errMsg = localErr instanceof Error ? localErr.message : String(localErr);
    errors.push(`App storage: ${errMsg}`);
    console.warn('Local backup copy failed:', localErr);
  }

  // On Android, try SAF first so the user can pick Downloads (if available)
  let chosenUri: string | null = null;
  if (Platform.OS === 'android') {
    try {
      const saf = FileSystem.StorageAccessFramework;
      if (saf && typeof saf.requestDirectoryPermissionsAsync === 'function') {
        const safDir = await saf.requestDirectoryPermissionsAsync();
        if (safDir.granted) {
          const safFileUri = await saf.createFileAsync(safDir.directoryUri, fileName, 'application/json');
          await FileSystem.writeAsStringAsync(safFileUri, content);
          chosenUri = safFileUri;
        } else {
          errors.push(`SAF: permission denied. ${SAF_HINT}`);
        }
      } else {
        errors.push('SAF: not available');
      }
    } catch (safErr) {
      const errMsg = safErr instanceof Error ? safErr.message : String(safErr);
      errors.push(`SAF: ${errMsg} (${SAF_HINT})`);
      console.warn('SAF directory write failed:', safErr);
    }
  }

  // Try cache directory first (always available, no permission needed)
  const cacheDir = FileSystem.cacheDirectory;
  if (!chosenUri && cacheDir) {
    try {
      const fileUri = `${cacheDir}${fileName}`;
      await FileSystem.writeAsStringAsync(fileUri, content);
      chosenUri = fileUri;
    } catch (cacheErr) {
      const errMsg = cacheErr instanceof Error ? cacheErr.message : String(cacheErr);
      errors.push(`Cache: ${errMsg}`);
      console.warn('Cache directory write failed:', cacheErr);
    }
  } else if (!cacheDir) {
    errors.push('Cache: directory not available');
  }

  // Try document directory
  const docDir = FileSystem.documentDirectory;
  if (!chosenUri && docDir) {
    try {
      const fileUri = `${docDir}${fileName}`;
      await FileSystem.writeAsStringAsync(fileUri, content);
      chosenUri = fileUri;
    } catch (docErr) {
      const errMsg = docErr instanceof Error ? docErr.message : String(docErr);
      errors.push(`Document: ${errMsg}`);
      console.warn('Document directory write failed:', docErr);
    }
  } else if (!docDir) {
    errors.push('Document: directory not available');
  }

  // Re-use local copy if no other destination worked
  if (!chosenUri && localCopy) {
    chosenUri = localCopy;
  }

  if (chosenUri) {
    await shareIfAvailable(chosenUri);
    return chosenUri;
  }

  // Last fallback: share raw JSON so the user can save to Drive/email manually
  try {
    await Share.share({
      title: 'LifePulse backup',
      message: content,
    });
    return 'shared://text';
  } catch (shareErr) {
    const errMsg = shareErr instanceof Error ? shareErr.message : String(shareErr);
    errors.push(`Share fallback: ${errMsg}`);
  }

  throw new Error(`Unable to save backup. Errors: ${errors.join('; ')}`);
}

export async function createLocalBackupSnapshot(state: LifePulseState) {
  const { fileName, content } = buildBackupPayload(state);
  return ensureLocalBackupCopy(fileName, content);
}

export async function exportOrShareBackup(state: LifePulseState) {
  const { content } = buildBackupPayload(state);
  let lastError: string | null = null;
  let dbBackupPath: string | null = null;

  try {
    dbBackupPath = await createDatabaseSnapshot();
  } catch (dbErr) {
    const dbMsg = dbErr instanceof Error ? dbErr.message : String(dbErr);
    lastError = `Database copy: ${dbMsg}`;
    console.warn('Database backup copy failed', dbErr);
  }

  try {
    const path = await createBackupFile(state);
    if (await Sharing.isAvailableAsync()) {
      const shareable = await ensureShareableFile(path);
      await Sharing.shareAsync(shareable, { dialogTitle: 'Share LifePulse backup' });
      return { ok: true, path: shareable, shared: true, dbBackupPath, error: lastError ?? undefined };
    }
    return { ok: true, path, shared: false, dbBackupPath, error: lastError ?? undefined };
  } catch (error) {
    lastError = error instanceof Error ? error.message : String(error);
  }

  try {
    await Share.share({
      title: 'LifePulse backup',
      message: content,
    });
    return { ok: true, path: null, shared: true, fallback: true, dbBackupPath, error: lastError ?? undefined };
  } catch (shareErr) {
    const shareMsg = shareErr instanceof Error ? shareErr.message : String(shareErr);
    return {
      ok: false,
      path: null,
      shared: false,
      dbBackupPath,
      error: `${lastError ?? ''} | text-share failed: ${shareMsg}`,
    };
  }
}

function buildBackupPayload(state: LifePulseState, prefix: string = BACKUP_PREFIX) {
  const payload: BackupPayload = {
    exportedAt: new Date().toISOString(),
    data: state,
  };
  return {
    fileName: `${prefix}${Date.now()}${BACKUP_EXT}`,
    content: JSON.stringify(payload, null, 2),
  };
}

export async function restoreMostRecentBackup(
  db: SQLiteDatabase,
  currentState?: LifePulseState,
): Promise<RestoreResult> {
  const { files, errors } = await listBackupFiles([BACKUP_EXT]);
  const backups = files
    .filter((file) => file.name.startsWith(BACKUP_PREFIX))
    .sort((a, b) => (b.modified ?? 0) - (a.modified ?? 0) || b.name.localeCompare(a.name));

  if (!backups.length) {
    return {
      ok: false,
      error: 'No backup found in app storage.',
      details: errors.join('; ') || undefined,
    };
  }

  const latest = backups[0]!;
  let parsed: BackupPayload;

  try {
    const content = await FileSystem.readAsStringAsync(latest.uri);
    parsed = JSON.parse(content) as BackupPayload;
  } catch (readErr) {
    const message = readErr instanceof Error ? readErr.message : String(readErr);
    return { ok: false, error: 'Unable to read latest backup file.', details: message };
  }

  const invalidReason = validateBackupShape(parsed);
  if (invalidReason) {
    return { ok: false, error: 'Backup is invalid or incomplete.', details: invalidReason };
  }

  if (currentState) {
    try {
      const safetyPayload = buildBackupPayload(currentState, SAFETY_PREFIX);
      await ensureLocalBackupCopy(safetyPayload.fileName, safetyPayload.content);
    } catch (safetyErr) {
      const message = safetyErr instanceof Error ? safetyErr.message : String(safetyErr);
      return {
        ok: false,
        error: 'Could not create a safety backup before restoring.',
        details: message,
      };
    }
  }

  try {
    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM cycle_profiles;');
      await db.runAsync('DELETE FROM goals;');
      await db.runAsync('DELETE FROM menstrual_cycles;');
      await db.runAsync('DELETE FROM land_plots;');
      await db.runAsync('DELETE FROM land_transactions;');
      await db.runAsync('DELETE FROM land_contract_payments;');
      await db.runAsync('DELETE FROM shopkeepers;');
      await db.runAsync('DELETE FROM shop_transactions;');
      await db.runAsync('DELETE FROM utility_bills;');
      await db.runAsync('DELETE FROM online_orders;');
      await db.runAsync('DELETE FROM subscriptions;');
      await db.runAsync('DELETE FROM land_contracts;');

      await insertCycleProfiles(db, parsed.data);
      await insertGoals(db, parsed.data);
      await insertCycles(db, parsed.data);
      await insertContracts(db, parsed.data);
      await insertLand(db, parsed.data);
      await insertLedger(db, parsed.data);
      await insertBills(db, parsed.data);
      await insertOrders(db, parsed.data);
      await insertSubscriptions(db, parsed.data);
      await insertContractPayments(db, parsed.data);
    });
    return { ok: true, path: latest.uri };
  } catch (applyErr) {
    const message = applyErr instanceof Error ? applyErr.message : String(applyErr);
    return { ok: false, error: 'Failed while applying backup to the database.', details: message };
  }
}

function validateBackupShape(payload?: BackupPayload) {
  if (!payload || typeof payload !== 'object' || !payload.data) {
    return 'Missing data payload.';
  }

  const requiredArrays: (keyof LifePulseState)[] = [
    'goals',
    'cycles',
    'cycleProfiles',
    'landPlots',
    'landTransactions',
    'landContracts',
    'landContractPayments',
    'shopkeepers',
    'shopTransactions',
    'utilityBills',
    'onlineOrders',
    'subscriptions',
  ];

  for (const key of requiredArrays) {
    if (!Array.isArray(payload.data[key])) {
      return `Expected "${String(key)}" to be an array.`;
    }
  }
  return null;
}

function parseTimestampFromName(name: string) {
  const match = name.match(/(\d{10,})/);
  if (!match) return null;
  const value = Number(match[1]);
  return Number.isFinite(value) ? value : null;
}

async function getWritableDirectoryCandidates(): Promise<string[]> {
  const extras = FileSystem as unknown as {
    temporaryDirectory?: string | null;
    externalDirectory?: string | null;
    externalStorageDirectory?: string | null;
  };
  const appIds = [
    Application.applicationId,
    'host.exp.exponent',
    'com.ahmadyar.LifePulseApp',
  ].filter(Boolean) as string[];

  const raw = [
    FileSystem.cacheDirectory,
    FileSystem.documentDirectory,
    extras.temporaryDirectory,
    extras.externalDirectory,
    extras.externalStorageDirectory,
    // Common Android public locations
    'file:///storage/emulated/0/Download/',
    'file:///sdcard/Download/',
  ];

  for (const id of appIds) {
    raw.push(`file:///data/data/${id}/files/`);
    raw.push(`file:///data/data/${id}/cache/`);
    raw.push(`file:///data/user/0/${id}/files/`);
    raw.push(`file:///data/user/0/${id}/cache/`);
  }

  const withBackups = raw
    .filter(Boolean)
    .flatMap((dir) => {
      const normalized = addSlash(dir!);
      return [normalized, `${normalized}backups/`];
    });

  return Array.from(new Set(withBackups));
}

async function shareIfAvailable(uri: string) {
  if (!(await Sharing.isAvailableAsync())) return;
  try {
    const shareable = await ensureShareableFile(uri);
    await Sharing.shareAsync(shareable, {
      dialogTitle: 'Share LifePulse backup',
    });
  } catch (shareError) {
    console.warn('Sharing backup failed', shareError);
  }
}

async function ensureShareableFile(uri: string) {
  if (uri.startsWith('file://')) return uri;
  const cacheDir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
  if (!cacheDir) return uri;
  const extension = uri.split('.').pop() || 'tmp';
  const target = `${addSlash(cacheDir)}share-${Date.now()}.${extension}`;
  try {
    const data = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
    await FileSystem.writeAsStringAsync(target, data, { encoding: FileSystem.EncodingType.Base64 });
    return target;
  } catch (error) {
    console.warn('Failed to prepare shareable file', error);
    return uri;
  }
}

async function insertCycleProfiles(db: SQLiteDatabase, state: LifePulseState) {
  if (!state.cycleProfiles?.length) return;
  for (const profile of state.cycleProfiles) {
    await db.runAsync(
      `INSERT OR REPLACE INTO cycle_profiles (id, name, summary) VALUES (?, ?, ?)`,
      [profile.id, profile.name, profile.summary ?? null],
    );
  }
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

async function insertContracts(db: SQLiteDatabase, state: LifePulseState) {
  if (!state.landContracts?.length) return;
  for (const contract of state.landContracts) {
    await db.runAsync(
      `INSERT OR REPLACE INTO land_contracts
        (id, tenant_name, plot_name, contract_value, advance_paid, start_date, end_date, notes, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        contract.id,
        contract.tenant_name,
        contract.plot_name,
        contract.contract_value,
        contract.advance_paid ?? 0,
        contract.start_date ?? null,
        contract.end_date ?? null,
        contract.notes ?? null,
        contract.status ?? 'active',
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

async function insertContractPayments(db: SQLiteDatabase, state: LifePulseState) {
  if (!state.landContractPayments?.length) return;
  for (const payment of state.landContractPayments) {
    await db.runAsync(
      `INSERT OR REPLACE INTO land_contract_payments (id, contract_id, amount, note, date)
       VALUES (?, ?, ?, ?, ?)`,
      [payment.id, payment.contract_id, payment.amount, payment.note ?? null, payment.date ?? null],
    );
  }
}
