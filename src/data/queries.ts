import { useNetInfo } from '@react-native-community/netinfo';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useRepository } from './DataProvider';
import { POLL_INTERVAL_MS, queryKeys } from './queryClient';
import type { Campaign } from './schemas';

/** Active campaigns, polled while on screen. Keeps showing the last good copy on failure. */
export function useCampaignsQuery() {
  const repository = useRepository();
  return useQuery({
    queryKey: queryKeys.campaigns,
    queryFn: repository.fetchCampaigns,
    refetchInterval: POLL_INTERVAL_MS,
  });
}

/** One campaign, polled while on screen; starts from the list's copy if there is one. */
export function useCampaignQuery(id: string) {
  const repository = useRepository();
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: queryKeys.campaign(id),
    queryFn: () => repository.fetchCampaign(id),
    refetchInterval: POLL_INTERVAL_MS,
    initialData: () =>
      queryClient.getQueryData<Campaign[]>(queryKeys.campaigns)?.find((c) => c.id === id),
    initialDataUpdatedAt: () => queryClient.getQueryState(queryKeys.campaigns)?.dataUpdatedAt,
  });
}

/** False only when the device reports no network; unknown counts as online. */
export function useIsOnline(): boolean {
  return useNetInfo().isConnected !== false;
}
