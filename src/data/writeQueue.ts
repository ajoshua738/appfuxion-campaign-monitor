import type { SQLiteDatabase } from 'expo-sqlite';

const writeQueues = new WeakMap<SQLiteDatabase, Promise<unknown>>();

/**
 * Runs work on one connection one after another. expo-sqlite transactions are per connection,
 * so two overlapping ones (the cache saving a poll while the alert store saves) fail with
 * "cannot start a transaction within a transaction", and a read in between sees a half-written
 * transaction. Reads that must see whole saves go through it too.
 */
export function writeExclusive<T>(db: SQLiteDatabase, work: () => Promise<T>): Promise<T> {
  const previous = writeQueues.get(db) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(work);
  writeQueues.set(db, next);
  return next;
}
