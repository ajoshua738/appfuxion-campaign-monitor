import { log } from '@/lib/log';

import type { ApiClient } from './api';
import type { CachedCampaigns, CampaignCache } from './campaignCache';
import type { Campaign } from './schemas';

export type CampaignRepository = ReturnType<typeof createCampaignRepository>;

/**
 * The one place screens get campaigns from. Fresh data comes from the API and is saved for
 * offline use; when the API fails, the error reaches the caller and the last saved copy
 * stays on screen (React Query keeps it, seeded from the cache at startup).
 */
export function createCampaignRepository(
  api: Pick<ApiClient, 'listCampaigns' | 'getCampaign'>,
  cache: CampaignCache,
  now: () => number = Date.now,
) {
  /** A failed write costs the offline copy, not the screen, so it is logged, not thrown. */
  const save = (write: Promise<void>) =>
    write.catch((error: unknown) => log('cache', `write failed: ${String(error)}`));

  return {
    async fetchCampaigns(): Promise<Campaign[]> {
      const campaigns = await api.listCampaigns();
      await save(cache.replaceAll(campaigns, now()));
      return campaigns;
    },

    async fetchCampaign(id: string): Promise<Campaign> {
      const campaign = await api.getCampaign(id);
      await save(cache.upsert(campaign, now()));
      return campaign;
    },

    loadCached(): Promise<CachedCampaigns> {
      return cache.getAll().catch((): CachedCampaigns => ({ campaigns: [], syncedAt: null }));
    },

    clearCache(): Promise<void> {
      return cache.clear();
    },
  };
}
