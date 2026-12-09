import type { SQLiteDatabase } from 'expo-sqlite';

import { writeExclusive } from '@/data/writeQueue';

/** Which campaigns have already been alerted, kept across restarts so they don't re-alert. */
export interface AlertStore {
  load(): Promise<Map<string, number>>;
  apply(changes: { alerted: [string, number][]; rearmed: string[] }): Promise<void>;
}

export function createSqliteAlertStore(db: SQLiteDatabase): AlertStore {
  return {
    async load() {
      const rows = await db.getAllAsync<{ campaign_id: string; alerted_at: number }>(
        'SELECT campaign_id, alerted_at FROM alert_state',
      );
      return new Map(rows.map((r) => [r.campaign_id, r.alerted_at]));
    },
    async apply({ alerted, rearmed }) {
      if (alerted.length === 0 && rearmed.length === 0) return;
      await writeExclusive(db, () =>
        db.withTransactionAsync(async () => {
          for (const [id, at] of alerted) {
            await db.runAsync(
              'INSERT OR REPLACE INTO alert_state (campaign_id, alerted_at) VALUES (?, ?)',
              id,
              at,
            );
          }
          for (const id of rearmed) {
            await db.runAsync('DELETE FROM alert_state WHERE campaign_id = ?', id);
          }
        }),
      );
    },
  };
}

export function createMemoryAlertStore(): AlertStore {
  const state = new Map<string, number>();
  return {
    load: async () => new Map(state),
    async apply({ alerted, rearmed }) {
      for (const [id, at] of alerted) state.set(id, at);
      for (const id of rearmed) state.delete(id);
    },
  };
}
