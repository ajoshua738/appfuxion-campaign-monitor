import type { SQLiteDatabase } from 'expo-sqlite';

const writeQueues = new WeakMap<SQLiteDatabase, Promise<unknown>>();

/**
 * Runs writes on one connection one after another. expo-sqlite transactions are per
 * connection, so two overlapping ones (the cache saving a poll while the alert store saves)
 * fail with "cannot start a transaction within a transaction".
 */
export function writeExclusive<T>(db: SQLiteDatabase, work: () => Promise<T>): Promise<T> {
  const previous = writeQueues.get(db) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(work);
  writeQueues.set(db, next);
  return next;
}
