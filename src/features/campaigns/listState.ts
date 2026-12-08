import { AppError } from '@/data/errors';
import type { Campaign } from '@/data/schemas';
import { failureRate, healthOf, sortWorstFirst, type Health } from '@/lib/health';

export type ListFilter = 'all' | Health;

export interface ListItem {
  campaign: Campaign;
  /** Scheduled campaigns haven't sent anything, so they have no health yet. */
  health: Health | 'scheduled';
  failureRate: number;
}

/**
 * - loading: first load, nothing saved yet
 * - error: nothing to show and the fetch failed (or the device is offline)
 * - empty: the server says there are no active campaigns
 * - ready: there are campaigns to show
 */
export type ListStatus = 'loading' | 'error' | 'empty' | 'ready';

/** How current the data on screen is. */
export type Freshness = { kind: 'live' } | { kind: 'offline' } | { kind: 'stale'; error: AppError };

export interface ListState {
  status: ListStatus;
  items: ListItem[];
  counts: Record<ListFilter, number>;
  runningCount: number;
  scheduledCount: number;
  freshness: Freshness;
  /** Why there's nothing to show, when status is "error". */
  blockingError: AppError | null;
}

interface Input {
  campaigns: Campaign[] | undefined;
  error: unknown;
  isOnline: boolean;
  filter: ListFilter;
}

/** Everything the list screen shows, worked out from the query. Pure, so it's unit-tested. */
export function deriveListState({ campaigns, error, isOnline, filter }: Input): ListState {
  const appError = error ? (error instanceof AppError ? error : new AppError('unknown')) : null;
  const freshness: Freshness = !isOnline
    ? { kind: 'offline' }
    : appError
      ? { kind: 'stale', error: appError }
      : { kind: 'live' };

  const running = sortWorstFirst((campaigns ?? []).filter((c) => c.status !== 'SCHEDULED'));
  const scheduled = (campaigns ?? [])
    .filter((c) => c.status === 'SCHEDULED')
    .sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor));

  const all: ListItem[] = [
    ...running.map((c) => ({ campaign: c, health: healthOf(c), failureRate: failureRate(c) })),
    ...scheduled.map((c) => ({ campaign: c, health: 'scheduled' as const, failureRate: 0 })),
  ];
  const counts: Record<ListFilter, number> = {
    all: all.length,
    highFailure: all.filter((i) => i.health === 'highFailure').length,
    atRisk: all.filter((i) => i.health === 'atRisk').length,
    healthy: all.filter((i) => i.health === 'healthy').length,
  };

  let status: ListStatus;
  let blockingError: AppError | null = null;
  if (campaigns === undefined) {
    if (appError || !isOnline) {
      status = 'error';
      blockingError = appError ?? new AppError('offline');
    } else {
      status = 'loading';
    }
  } else {
    status = campaigns.length === 0 ? 'empty' : 'ready';
  }

  return {
    status,
    items: filter === 'all' ? all : all.filter((i) => i.health === filter),
    counts,
    runningCount: running.length,
    scheduledCount: scheduled.length,
    freshness,
    blockingError,
  };
}
