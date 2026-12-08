import { AppError } from '@/data/errors';
import type { Campaign } from '@/data/schemas';

import { deriveListState } from '../listState';

let n = 0;
function campaign(sentCount: number, failedCount: number, extra: Partial<Campaign> = {}): Campaign {
  n++;
  return {
    id: `c${n}`,
    tenantId: 't',
    tenantName: 'Tenant',
    name: `Campaign ${n}`,
    channel: 'SMS',
    status: 'RUNNING',
    totalRecipients: 1000,
    sentCount,
    failedCount,
    pendingCount: 1000 - sentCount - failedCount,
    retryingCount: 0,
    throughputPerMin: 100,
    etaSeconds: 60,
    template: { title: 'T', body: 'B', imageUrl: null },
    createdAt: '2026-12-08T10:00:00.000Z',
    scheduledFor: '2026-12-08T10:00:00.000Z',
    startedAt: '2026-12-08T10:00:00.000Z',
    completedAt: null,
    updatedAt: '2026-12-08T10:00:00.000Z',
    ...extra,
  };
}

const red = campaign(70, 30);
const amber = campaign(83, 17);
const green = campaign(97, 3);
const later = campaign(0, 0, { status: 'SCHEDULED', scheduledFor: '2026-12-08T12:00:00.000Z' });
const sooner = campaign(0, 0, { status: 'SCHEDULED', scheduledFor: '2026-12-08T11:00:00.000Z' });
const all = [green, later, red, sooner, amber];

const base = { campaigns: all, error: null, isOnline: true, filter: 'all' as const };

describe('deriveListState', () => {
  it('shows running campaigns worst first, then scheduled ones by start time', () => {
    const state = deriveListState(base);
    expect(state.status).toBe('ready');
    expect(state.items.map((i) => i.campaign.id)).toEqual(
      [red, amber, green, sooner, later].map((c) => c.id),
    );
    expect(state.items.map((i) => i.health)).toEqual([
      'highFailure',
      'atRisk',
      'healthy',
      'scheduled',
      'scheduled',
    ]);
  });

  it('counts each filter and keeps scheduled campaigns out of the health filters', () => {
    const state = deriveListState(base);
    expect(state.counts).toEqual({ all: 5, highFailure: 1, atRisk: 1, healthy: 1 });
    expect(state).toMatchObject({ runningCount: 3, scheduledCount: 2 });
  });

  it('filters by health', () => {
    const state = deriveListState({ ...base, filter: 'atRisk' });
    expect(state.items.map((i) => i.campaign.id)).toEqual([amber.id]);
    expect(state.counts.all).toBe(5);
  });

  it('is loading on a first fetch with nothing saved', () => {
    const state = deriveListState({ ...base, campaigns: undefined });
    expect(state).toMatchObject({ status: 'loading', blockingError: null });
  });

  it('is an error when the first fetch fails with nothing saved', () => {
    const error = new AppError('timeout');
    const state = deriveListState({ ...base, campaigns: undefined, error });
    expect(state).toMatchObject({ status: 'error', blockingError: error });
  });

  it('is an offline error when the device is offline with nothing saved', () => {
    const state = deriveListState({ ...base, campaigns: undefined, isOnline: false });
    expect(state.status).toBe('error');
    expect(state.blockingError?.kind).toBe('offline');
  });

  it('keeps showing saved campaigns when a refresh fails, marked stale', () => {
    const error = new AppError('unreachable');
    const state = deriveListState({ ...base, error });
    expect(state.status).toBe('ready');
    expect(state.freshness).toEqual({ kind: 'stale', error });
  });

  it('says offline rather than stale when the device has no network', () => {
    const state = deriveListState({ ...base, isOnline: false, error: new AppError('offline') });
    expect(state.freshness).toEqual({ kind: 'offline' });
  });

  it('is empty when the server has no active campaigns', () => {
    expect(deriveListState({ ...base, campaigns: [] }).status).toBe('empty');
  });

  it('wraps an unexpected error so the screen can still describe it', () => {
    const state = deriveListState({ ...base, campaigns: undefined, error: new Error('boom') });
    expect(state.blockingError?.kind).toBe('unknown');
  });
});
