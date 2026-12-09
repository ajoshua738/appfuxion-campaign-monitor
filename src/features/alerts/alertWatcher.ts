import type { QueryClient } from '@tanstack/react-query';
import { create } from 'zustand';

import { queryKeys } from '@/data/queryClient';
import type { Campaign } from '@/data/schemas';
import { log } from '@/lib/log';

import { decideAlerts } from './alertRules';
import type { AlertStore } from './alertStore';

/** Alert times by campaign, for the "Alert sent at…" line on the detail screen. */
export const useAlertLog = create<{ sentAt: Record<string, number> }>(() => ({ sentAt: {} }));

interface Options {
  queryClient: QueryClient;
  store: AlertStore;
  notify: (campaign: Campaign) => Promise<void>;
  isEnabled: () => boolean;
  now?: () => number;
}

/**
 * Checks every fresh campaign list against the crossing rule. It listens to React Query's
 * cache rather than living in a screen, so it runs whichever screen is open. Checks run one at
 * a time, so two quick polls can't both alert the same campaign.
 */
export async function startAlertWatcher({
  queryClient,
  store,
  notify,
  isEnabled,
  now = Date.now,
}: Options): Promise<() => void> {
  const state = await store.load();
  log('alerts', `watching; ${state.size} campaign(s) already alerted`);
  useAlertLog.setState({ sentAt: Object.fromEntries(state) });
  let queue = Promise.resolve();

  async function check(campaigns: Campaign[]) {
    if (!isEnabled()) return;
    const decision = decideAlerts(campaigns, state);
    const at = now();
    for (const c of decision.notify) {
      try {
        await notify(c);
        log('alerts', `sent for ${c.id}`);
      } catch (error) {
        // Not marked as alerted, so the next poll tries again.
        log('alerts', `notify failed for ${c.id}: ${String(error)}`);
        decision.alerted = decision.alerted.filter((id) => id !== c.id);
      }
    }
    for (const id of decision.alerted) state.set(id, at);
    for (const id of decision.rearmed) state.delete(id);
    if (decision.rearmed.length) log('alerts', `re-armed ${decision.rearmed.join(', ')}`);
    useAlertLog.setState({ sentAt: Object.fromEntries(state) });
    await store
      .apply({ alerted: decision.alerted.map((id) => [id, at]), rearmed: decision.rearmed })
      .catch((error: unknown) => log('alerts', `save failed: ${String(error)}`));
  }

  return queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'success') return;
    if (event.query.queryKey[0] !== queryKeys.campaigns[0]) return;
    const campaigns = event.query.state.data as Campaign[] | undefined;
    if (!campaigns) return;
    queue = queue.then(() => check(campaigns));
  });
}
