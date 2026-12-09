import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';

import { log } from '@/lib/log';

const DB_NAME = 'campaign-monitor.db';
const KEY_NAME = 'db-encryption-key';

/**
 * Schema history: entry n upgrades the database from version n to n + 1. Never edit a shipped
 * entry; add a new one.
 */
const MIGRATIONS: string[] = [
  `CREATE TABLE campaigns (
     id TEXT PRIMARY KEY NOT NULL,
     status TEXT NOT NULL,
     data TEXT NOT NULL,
     synced_at INTEGER NOT NULL
   );
   CREATE INDEX campaigns_status ON campaigns (status);
   CREATE TABLE meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);`,
  // v2: campaigns already alerted, so a restart doesn't alert them again.
  `CREATE TABLE alert_state (
     campaign_id TEXT PRIMARY KEY NOT NULL,
     alerted_at INTEGER NOT NULL
   );`,
];

/**
 * Opens the offline cache, encrypted with SQLCipher. The 256-bit key is random per install
 * and lives in the Android Keystore / iOS Keychain via SecureStore, never in the app.
 * If the file can't be opened with the key (e.g. the key was wiped), the cache is rebuilt:
 * it only ever holds data the server can send again.
 */
export async function openDatabase(): Promise<SQLite.SQLiteDatabase> {
  const key = await getOrCreateKey();
  try {
    return await openWithKey(key);
  } catch (error) {
    log('db', `open failed (${String(error)}); rebuilding the cache`);
    await SQLite.deleteDatabaseAsync(DB_NAME).catch(() => undefined);
    return openWithKey(key);
  }
}

async function openWithKey(key: string): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DB_NAME);
  try {
    // Must run before anything reads the file. The key is our own hex, checked below.
    await db.execAsync(`PRAGMA key = "x'${key}'";`);
    await db.getFirstAsync('SELECT count(*) FROM sqlite_master'); // fails on a wrong key
    await db.execAsync('PRAGMA journal_mode = WAL;');
    await migrate(db);
    return db;
  } catch (error) {
    await db.closeAsync().catch(() => undefined);
    throw error;
  }
}

async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const from = row?.user_version ?? 0;
  for (let version = from; version < MIGRATIONS.length; version++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[version]!);
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
    log('db', `migrated to version ${version + 1}`);
  }
}

async function getOrCreateKey(): Promise<string> {
  const existing = await SecureStore.getItemAsync(KEY_NAME);
  if (existing && /^[0-9a-f]{64}$/.test(existing)) return existing;
  const bytes = await Crypto.getRandomBytesAsync(32);
  const key = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  await SecureStore.setItemAsync(KEY_NAME, key, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  return key;
}
