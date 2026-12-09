import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { queryKeys } from '@/data/queryClient';
import type { Campaign } from '@/data/schemas';

import {
  BODY_MAX,
  describePreview,
  TITLE_MAX,
  type DeviceWidth,
  type Platform,
} from './previewSpec';

/** Previewer state. Starts from a campaign's template when opened from one, else empty. */
export function usePreviewViewModel(campaignId: string | undefined) {
  const queryClient = useQueryClient();
  const [campaign] = useState<Campaign | undefined>(() =>
    campaignId ? findCampaign(queryClient, campaignId) : undefined,
  );

  const [title, setTitle] = useState(campaign?.template.title ?? '');
  const [body, setBody] = useState(campaign?.template.body ?? '');
  const [imageUrl, setImageUrl] = useState(campaign?.template.imageUrl ?? '');
  const [platform, setPlatform] = useState<Platform>('android');
  const [expanded, setExpanded] = useState(false);
  const [width, setWidth] = useState<DeviceWidth>('phone');

  const image = validImageUrl(imageUrl);
  const spec = describePreview({ platform, expanded, width, hasImage: image !== null });

  return {
    campaign,
    appName: campaign?.tenantName ?? 'Your app',
    title,
    setTitle: (v: string) => setTitle(v.slice(0, TITLE_MAX)),
    body,
    setBody: (v: string) => setBody(v.slice(0, BODY_MAX)),
    imageUrl,
    setImageUrl,
    image,
    imageError: imageUrl.trim() !== '' && image === null ? 'Use an http(s) image address' : null,
    platform,
    setPlatform,
    expanded,
    setExpanded,
    width,
    setWidth,
    spec,
    reset() {
      setTitle(campaign?.template.title ?? '');
      setBody(campaign?.template.body ?? '');
      setImageUrl(campaign?.template.imageUrl ?? '');
    },
  };
}

function findCampaign(
  queryClient: ReturnType<typeof useQueryClient>,
  id: string,
): Campaign | undefined {
  return (
    queryClient.getQueryData<Campaign>(queryKeys.campaign(id)) ??
    queryClient.getQueryData<Campaign[]>(queryKeys.campaigns)?.find((c) => c.id === id)
  );
}

export function validImageUrl(input: string): string | null {
  const value = input.trim();
  return /^https?:\/\/\S+$/i.test(value) ? value : null;
}
