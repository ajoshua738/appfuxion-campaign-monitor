import type { SQLiteDatabase } from 'expo-sqlite';

import { writeExclusive } from '../writeQueue';

describe('writeExclusive', () => {
  it('runs writes on one connection one at a time, even after a failure', async () => {
    const db = {} as SQLiteDatabase;
    const events: string[] = [];
    const slow =
      (name: string, ms: number, fail = false) =>
      async () => {
        events.push(`${name} start`);
        await new Promise((r) => setTimeout(r, ms));
        events.push(`${name} end`);
        if (fail) throw new Error(name);
      };
    const a = writeExclusive(db, slow('a', 20, true));
    const b = writeExclusive(db, slow('b', 5));
    await expect(a).rejects.toThrow('a');
    await b;
    expect(events).toEqual(['a start', 'a end', 'b start', 'b end']);
  });
});
