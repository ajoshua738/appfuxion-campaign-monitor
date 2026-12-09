import { QueryClient } from '@tanstack/react-query';

import { queryKeys } from '@/data/queryClient';
import type { Campaign } from '@/data/schemas';

import { decideAlerts, MIN_PROCESSED } from '../alertRules';
import { createMemoryAlertStore } from '../alertStore';
import { startAlertWatcher, useAlertLog } from '../alertWatcher';

function campaign(id: string, failed: number, sent = 1000 - failed): Campaign {
  return {
    id,
    tenantId: 't',
    tenantName: 'Tenant',
    name: `Campaign ${id}`,
    channel: 'PUSH',
    status: 'RUNNING',
    totalRecipients: 10_000,
    sentCount: sent,
    failedCount: failed,
    pendingCount: 10_000 - sent - failed,
    retryingCount: 0,
    throughputPerMin: 100,
    etaSeconds: 60,
    template: { title: 'T', body: 'B', imageUrl: null },
    createdAt: '2026-12-08T10:00:00.000Z',
    scheduledFor: '2026-12-08T10:00:00.000Z',
    startedAt: '2026-12-08T10:00:00.000Z',
    completedAt: null,
    updatedAt: '2026-12-08T10:00:00.000Z',
  };
}

describe('decideAlerts', () => {
  it('alerts a campaign that goes above 20%', () => {
    const d = decideAlerts([campaign('a', 201)], new Map());
    expect(d.notify.map((c) => c.id)).toEqual(['a']);
  });

  it('does not alert at exactly 20%', () => {
    expect(decideAlerts([campaign('a', 200)], new Map()).notify).toEqual([]);
  });

  it('alerts only once while it stays above', () => {
    expect(decideAlerts([campaign('a', 300)], new Map([['a', 1]])).notify).toEqual([]);
  });

  it('re-arms below 18%, not on a wobble just under 20%', () => {
    expect(decideAlerts([campaign('a', 195)], new Map([['a', 1]])).rearmed).toEqual([]);
    expect(decideAlerts([campaign('a', 170)], new Map([['a', 1]])).rearmed).toEqual(['a']);
  });

  it('waits for enough messages before trusting the rate', () => {
    expect(decideAlerts([campaign('a', 3, 2)], new Map()).notify).toEqual([]);
    expect(MIN_PROCESSED).toBeGreaterThan(5);
  });

  it('ignores scheduled campaigns', () => {
    const c = { ...campaign('a', 300), status: 'SCHEDULED' as const };
    expect(decideAlerts([c], new Map()).notify).toEqual([]);
  });
});

describe('startAlertWatcher', () => {
  async function setUp(enabled = true) {
    const queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
    const store = createMemoryAlertStore();
    const notify = jest.fn(async (_c: Campaign) => undefined);
    const stop = await startAlertWatcher({
      queryClient,
      store,
      notify,
      isEnabled: () => enabled,
      now: () => 1000,
    });
    const poll = async (campaigns: Campaign[]) => {
      await queryClient.fetchQuery({
        queryKey: queryKeys.campaigns,
        queryFn: async () => campaigns,
        staleTime: 0,
      });
      await new Promise((r) => setTimeout(r, 0));
    };
    return { queryClient, store, notify, stop, poll };
  }

  it('gives exactly one notification across polls, and again after re-arming', async () => {
    const { notify, poll, stop, store } = await setUp();
    await poll([campaign('a', 100)]);
    await poll([campaign('a', 210)]);
    await poll([campaign('a', 240)]);
    await poll([campaign('a', 260)]);
    expect(notify).toHaveBeenCalledTimes(1);
    expect(await store.load()).toEqual(new Map([['a', 1000]]));
    expect(useAlertLog.getState().sentAt).toEqual({ a: 1000 });

    await poll([campaign('a', 150)]);
    await poll([campaign('a', 220)]);
    expect(notify).toHaveBeenCalledTimes(2);
    stop();
  });

  it('remembers alerts across a restart', async () => {
    const first = await setUp();
    await first.poll([campaign('a', 250)]);
    first.stop();

    const queryClient = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
    const notify = jest.fn(async () => undefined);
    const stop = await startAlertWatcher({
      queryClient,
      store: first.store,
      notify,
      isEnabled: () => true,
    });
    await queryClient.fetchQuery({
      queryKey: queryKeys.campaigns,
      queryFn: async () => [campaign('a', 260)],
    });
    await new Promise((r) => setTimeout(r, 0));
    expect(notify).not.toHaveBeenCalled();
    stop();
  });

  it('retries on the next poll when posting the notification fails', async () => {
    const { notify, poll, stop } = await setUp();
    notify.mockRejectedValueOnce(new Error('denied'));
    await poll([campaign('a', 250)]);
    await poll([campaign('a', 250)]);
    expect(notify).toHaveBeenCalledTimes(2);
    stop();
  });

  it('does nothing while alerts are switched off', async () => {
    const { notify, poll, stop } = await setUp(false);
    await poll([campaign('a', 250)]);
    expect(notify).not.toHaveBeenCalled();
    stop();
  });
});
