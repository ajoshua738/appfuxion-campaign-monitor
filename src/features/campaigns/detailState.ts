import { AppError } from '@/data/errors';
import type { Campaign } from '@/data/schemas';
import { failureRate, healthOf, type Health } from '@/lib/health';

import { freshnessOf, toAppError, type Freshness } from './freshness';

/**
 * - loading: opened from a link before anything is known about the campaign
 * - error: nothing to show and the fetch failed
 * - notFound: the server says it doesn't exist (deleted, or a stale link)
 * - ready: there is a campaign to show
 */
export type DetailStatus = 'loading' | 'error' | 'notFound' | 'ready';

export interface DetailState {
  status: DetailStatus;
  campaign: Campaign | null;
  health: Health | 'scheduled' | null;
  failureRate: number;
  freshness: Freshness;
  blockingError: AppError | null;
}

interface Input {
  campaign: Campaign | undefined;
  error: unknown;
  isOnline: boolean;
}

export function deriveDetailState({ campaign, error, isOnline }: Input): DetailState {
  const appError = toAppError(error);
  const base = { freshness: freshnessOf(appError, isOnline), failureRate: 0, health: null };

  if (appError?.kind === 'not_found') {
    return { ...base, status: 'notFound', campaign: null, blockingError: appError };
  }
  if (!campaign) {
    const blocking = appError ?? (isOnline ? null : new AppError('offline'));
    return {
      ...base,
      status: blocking ? 'error' : 'loading',
      campaign: null,
      blockingError: blocking,
    };
  }
  const scheduled = campaign.status === 'SCHEDULED';
  return {
    ...base,
    status: 'ready',
    campaign,
    health: scheduled ? 'scheduled' : healthOf(campaign),
    failureRate: failureRate(campaign),
    blockingError: null,
  };
}
