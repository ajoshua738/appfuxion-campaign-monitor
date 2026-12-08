import { QueryClient } from '@tanstack/react-query';

import { AppError } from './errors';

/** How often open screens refresh while the app is in the foreground. */
export const POLL_INTERVAL_MS = 5_000;
const MAX_RETRIES = 3;
const MAX_RETRY_DELAY_MS = 8_000;

export const queryKeys = {
  campaigns: ['campaigns'] as const,
  campaign: (id: string) => ['campaign', id] as const,
};

/** Retry only what may fix itself: never a wrong key, a 404 or a contract break. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_RETRIES) return false;
  return error instanceof AppError ? error.retryable : true;
}

/** Exponential backoff: 1 s, 2 s, 4 s, capped at 8 s. */
export function retryDelay(attemptIndex: number): number {
  return Math.min(1000 * 2 ** attemptIndex, MAX_RETRY_DELAY_MS);
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: shouldRetry,
        retryDelay,
        staleTime: 2_000,
        gcTime: 30 * 60_000,
      },
    },
  });
}
