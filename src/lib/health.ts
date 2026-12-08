import type { Campaign } from '@/data/schemas';

/** At or above this failure rate a campaign is AT_RISK (amber). */
export const AT_RISK_THRESHOLD = 0.15;
/** Above this failure rate a campaign is HIGH_FAILURE (red) and raises an alert. */
export const HIGH_FAILURE_THRESHOLD = 0.2;

export type Health = 'healthy' | 'atRisk' | 'highFailure';

type Counts = Pick<Campaign, 'sentCount' | 'failedCount'>;

/** Final failures among the recipients finished so far; 0 before anything is processed. */
export function failureRate({ sentCount, failedCount }: Counts): number {
  const processed = sentCount + failedCount;
  return processed === 0 ? 0 : failedCount / processed;
}

export function healthOf(campaign: Counts): Health {
  const rate = failureRate(campaign);
  if (rate > HIGH_FAILURE_THRESHOLD) return 'highFailure';
  if (rate >= AT_RISK_THRESHOLD) return 'atRisk';
  return 'healthy';
}

const severity: Record<Health, number> = { highFailure: 0, atRisk: 1, healthy: 2 };

/** Red first, then amber, then green; within a level, the highest failure rate first. */
export function sortWorstFirst<T extends Counts & { name: string }>(campaigns: readonly T[]): T[] {
  return [...campaigns].sort(
    (a, b) =>
      severity[healthOf(a)] - severity[healthOf(b)] ||
      failureRate(b) - failureRate(a) ||
      a.name.localeCompare(b.name),
  );
}
