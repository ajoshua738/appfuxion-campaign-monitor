import type { Campaign } from '@/data/schemas';
import { failureRate, HIGH_FAILURE_THRESHOLD } from '@/lib/health';

/**
 * Re-arm a little below the alert line, so a rate wobbling around 20% (20.1, 19.9, 20.1…)
 * doesn't send an alert on every poll.
 */
export const REARM_BELOW = 0.18;
/** Below this many processed messages a rate is noise: 2 failures of the first 5 is 40%. */
export const MIN_PROCESSED = 50;

/** Campaign id → when its alert was sent. A campaign in here is not armed. */
export type AlertState = ReadonlyMap<string, number>;

export interface AlertDecision {
  notify: Campaign[];
  /** Newly alerted campaigns, to save with their time. */
  alerted: string[];
  /** Campaigns back under the re-arm line, to forget. */
  rearmed: string[];
}

/**
 * The crossing rule: alert once when a campaign goes above 20%, and again only after it has
 * come back below 18% and crossed again. A campaign first seen above 20% alerts too: nobody
 * has been told yet.
 */
export function decideAlerts(campaigns: Campaign[], state: AlertState): AlertDecision {
  const decision: AlertDecision = { notify: [], alerted: [], rearmed: [] };
  for (const c of campaigns) {
    if (c.status === 'SCHEDULED') continue;
    const processed = c.sentCount + c.failedCount;
    const rate = failureRate(c);
    const alerted = state.has(c.id);
    if (!alerted && processed >= MIN_PROCESSED && rate > HIGH_FAILURE_THRESHOLD) {
      decision.notify.push(c);
      decision.alerted.push(c.id);
    } else if (alerted && rate < REARM_BELOW) {
      decision.rearmed.push(c.id);
    }
  }
  return decision;
}
