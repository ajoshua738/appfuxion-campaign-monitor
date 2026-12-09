import type { SQLiteDatabase } from 'expo-sqlite';

import { CampaignSchema, type Campaign } from './schemas';
import { writeExclusive } from './writeQueue';

export interface CachedCampaigns {
  campaigns: Campaign[];
  /** When the list was last fetched from the server; null if never. */
  syncedAt: number | null;
}

/** The offline copy of campaigns. Like a Room DAO; an in-memory version backs tests. */
export interface CampaignCache {
  /** Replaces the cached list with a fresh one from the server. */
  replaceAll(campaigns: Campaign[], syncedAt: number): Promise<void>;
  upsert(campaign: Campaign, syncedAt: number): Promise<void>;
  getAll(): Promise<CachedCampaigns>;
  clear(): Promise<void>;
}

const LIST_SYNCED_AT = 'campaigns_synced_at';

export function createSqliteCampaignCache(db: SQLiteDatabase): CampaignCache {
  const insert = (c: Campaign, syncedAt: number) =>
    db.runAsync(
      'INSERT OR REPLACE INTO campaigns (id, status, data, synced_at) VALUES (?, ?, ?, ?)',
      c.id,
      c.status,
      JSON.stringify(c),
      syncedAt,
    );

  return {
    replaceAll(campaigns, syncedAt) {
      return writeExclusive(db, () =>
        db.withTransactionAsync(async () => {
          await db.runAsync('DELETE FROM campaigns');
          for (const c of campaigns) await insert(c, syncedAt);
          await db.runAsync(
            'INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)',
            LIST_SYNCED_AT,
            String(syncedAt),
          );
        }),
      );
    },

    async upsert(campaign, syncedAt) {
      await writeExclusive(db, () => insert(campaign, syncedAt));
    },

    getAll() {
      // Queued too: on the same connection a read during a poll's save sees the half-written
      // table (one row after the DELETE), which Settings showed as "1 campaigns".
      return writeExclusive(db, async () => {
        const rows = await db.getAllAsync<{ data: string }>('SELECT data FROM campaigns');
        const meta = await db.getFirstAsync<{ value: string }>(
          'SELECT value FROM meta WHERE key = ?',
          LIST_SYNCED_AT,
        );
        return { campaigns: parseRows(rows), syncedAt: meta ? Number(meta.value) : null };
      });
    },

    async clear() {
      await writeExclusive(db, () =>
        db.withTransactionAsync(async () => {
          await db.runAsync('DELETE FROM campaigns');
          await db.runAsync('DELETE FROM meta WHERE key = ?', LIST_SYNCED_AT);
        }),
      );
    },
  };
}

/** Rows saved by an older app version may not fit today's schema; those are skipped. */
function parseRows(rows: { data: string }[]): Campaign[] {
  return rows.flatMap((row) => {
    try {
      const parsed = CampaignSchema.safeParse(JSON.parse(row.data));
      return parsed.success ? [parsed.data] : [];
    } catch {
      return [];
    }
  });
}

/** Used when the database can't be opened, and in tests. Lasts only while the app runs. */
export function createMemoryCampaignCache(): CampaignCache {
  let campaigns = new Map<string, Campaign>();
  let syncedAt: number | null = null;
  return {
    async replaceAll(list, at) {
      campaigns = new Map(list.map((c) => [c.id, c]));
      syncedAt = at;
    },
    async upsert(c) {
      campaigns.set(c.id, c);
    },
    async getAll() {
      return { campaigns: [...campaigns.values()], syncedAt };
    },
    async clear() {
      campaigns.clear();
      syncedAt = null;
    },
  };
}
