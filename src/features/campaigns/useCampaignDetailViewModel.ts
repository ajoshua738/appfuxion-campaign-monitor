import { useState } from 'react';

import { useCampaignQuery, useIsOnline } from '@/data/queries';

import { deriveDetailState } from './detailState';

export function useCampaignDetailViewModel(id: string) {
  const query = useCampaignQuery(id);
  const isOnline = useIsOnline();
  const [isPullRefreshing, setPullRefreshing] = useState(false);

  return {
    ...deriveDetailState({ campaign: query.data, error: query.error, isOnline }),
    updatedAt: query.dataUpdatedAt || null,
    isFetching: query.isFetching,
    isPullRefreshing,
    async pullToRefresh() {
      setPullRefreshing(true);
      try {
        await query.refetch();
      } finally {
        setPullRefreshing(false);
      }
    },
    retry: () => void query.refetch(),
  };
}

export type CampaignDetailViewModel = ReturnType<typeof useCampaignDetailViewModel>;
