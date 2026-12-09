import { AppError } from '@/data/errors';

/** How current the data on screen is. */
export type Freshness = { kind: 'live' } | { kind: 'offline' } | { kind: 'stale'; error: AppError };

export function toAppError(error: unknown): AppError | null {
  if (!error) return null;
  return error instanceof AppError ? error : new AppError('unknown');
}

/** Offline beats stale: with no network, the error is just a symptom of that. */
export function freshnessOf(error: AppError | null, isOnline: boolean): Freshness {
  if (!isOnline) return { kind: 'offline' };
  if (error) return { kind: 'stale', error };
  return { kind: 'live' };
}
