import { useState } from 'react';

import { useCampaignsQuery, useIsOnline } from '@/data/queries';

import { deriveListState, type ListFilter } from './listState';

/** The list screen's ViewModel: query state in, everything the screen renders out. */
export function useCampaignListViewModel() {
  const query = useCampaignsQuery();
  const isOnline = useIsOnline();
  const [filter, setFilter] = useState<ListFilter>('all');
  // Only a pull shows the pull spinner; background polling stays invisible.
  const [isPullRefreshing, setPullRefreshing] = useState(false);

  const state = deriveListState({
    campaigns: query.data,
    error: query.error,
    isOnline,
    filter,
  });

  return {
    ...state,
    filter,
    setFilter,
    updatedAt: query.dataUpdatedAt || null,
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
    isFetching: query.isFetching,
  };
}

export type CampaignListViewModel = ReturnType<typeof useCampaignListViewModel>;
